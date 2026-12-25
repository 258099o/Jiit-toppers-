import 'server-only';

import { fixedWindowCount } from '@/lib/server/fixed-window-result.mjs';
import { idempotencyClaimDeleteScript, idempotencyClaimSetScript } from '@/lib/server/idempotency-redis.mjs';
import { getCircuitBreaker } from '@/lib/http/circuit-breaker.mjs';

const redisCircuit = getCircuitBreaker('upstash-redis', { failureThreshold: 5, cooldownMs: 10_000 });

async function redisFetch(input: string, init: RequestInit) {
  return redisCircuit.execute(async () => {
    const response = await fetch(input, init);
    if (!response.ok) throw new Error('Redis request failed');
    // Upstash REST can report command failures in an HTTP 200 response.
    // Count those as dependency failures too, including per-command pipeline errors.
    const payload = await response.clone().json().catch(() => null) as
      | { error?: string }
      | Array<{ error?: string }>
      | null;
    if (payload === null) throw new Error('Redis returned an invalid response');
    if (!Array.isArray(payload) && payload.error) {
      throw new Error('Redis command failed');
    }
    if (Array.isArray(payload) && payload.some(item => item?.error)) {
      throw new Error('Redis pipeline command failed');
    }
    return response;
  });
}

type CacheEntry = { value: unknown; expiresAt: number };
type CounterEntry = { count: number; expiresAt: number };

const memCache = globalThis.__jtMemCache ?? new Map<string, CacheEntry>();
const memCounters = globalThis.__jtMemCounters ?? new Map<string, CounterEntry>();

declare global {
  var __jtMemCache: Map<string, CacheEntry> | undefined;
  var __jtMemCounters: Map<string, CounterEntry> | undefined;
}

if (!globalThis.__jtMemCache) globalThis.__jtMemCache = memCache;
if (!globalThis.__jtMemCounters) globalThis.__jtMemCounters = memCounters;

function redisConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

export function getCacheDriver(): 'redis' | 'memory' {
  return redisConfig() ? 'redis' : 'memory';
}

export async function getCacheHealth(): Promise<'connected' | 'unavailable' | 'memory'> {
  if (!redisConfig()) return 'memory';
  const response = await redisCommand<string>(['PING']);
  return response === 'PONG' ? 'connected' : 'unavailable';
}

async function redisCommand<T = unknown>(command: (string | number)[]): Promise<T | null> {
  const cfg = redisConfig();
  if (!cfg) return null;
  try {
    const res = await redisFetch(cfg.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    });
    const body = (await res.json()) as { result?: T; error?: string };
    if (body?.error) return null;
    return body?.result ?? null;
  } catch {
    return null;
  }
}

async function redisSetIfAbsent(key: string, value: unknown, ttlSeconds: number): Promise<boolean> {
  const cfg = redisConfig();
  if (!cfg) throw new Error('Redis is not configured');
  const response = await redisFetch(cfg.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(['SET', key, JSON.stringify(value), 'EX', ttlSeconds, 'NX']),
    cache: 'no-store',
    signal: AbortSignal.timeout(1500),
  });
  if (!response.ok) throw new Error('Distributed cache unavailable');
  const payload = (await response.json()) as { result?: string | null; error?: string };
  if (payload.error) throw new Error('Distributed cache command failed');
  if (payload.result === 'OK') return true;
  if (payload.result === null) return false;
  throw new Error('Unexpected Redis SET NX response');
}

async function redisPipeline<T = unknown[]>(commands: (string | number)[][]): Promise<T | null> {
  const cfg = redisConfig();
  if (!cfg) return null;
  try {
    const res = await redisFetch(`${cfg.url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(commands),
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    });
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function pruneMemoryCache(now = Date.now()) {
  if (memCache.size <= 2_000) return;
  for (const [key, entry] of memCache.entries()) {
    if (entry.expiresAt <= now) memCache.delete(key);
  }
}

/** Reads a JSON value from Redis (when configured) with in-memory fallback. */
export async function cacheGetJson<T>(key: string): Promise<T | null> {
  const now = Date.now();
  if (redisConfig()) {
    const raw = await redisCommand<string | null>(['GET', key]);
    if (typeof raw === 'string') {
      try { return JSON.parse(raw) as T; } catch { return null; }
    }
  }
  const hit = memCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= now) {
    memCache.delete(key);
    return null;
  }
  return hit.value as T;
}

/** Stores a JSON value in Redis (TTL seconds) and local memory fallback. */
export async function cacheSetJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const safeTtl = Math.max(1, Math.floor(ttlSeconds));
  const now = Date.now();
  pruneMemoryCache(now);
  memCache.set(key, { value, expiresAt: now + safeTtl * 1000 });
  if (redisConfig()) await redisCommand(['SET', key, JSON.stringify(value), 'EX', safeTtl]);
}

/** Reads a JSON value only from the configured shared Redis store. */
export async function cacheGetJsonStrict<T>(key: string): Promise<T | null> {
  const cfg = redisConfig();
  if (!cfg) throw new Error('Shared Redis is not configured');
  const response = await redisFetch(cfg.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(['GET', key]),
    cache: 'no-store',
    signal: AbortSignal.timeout(1500),
  });
  if (!response.ok) throw new Error('Distributed cache unavailable');
  const payload = (await response.json()) as { result?: string | null; error?: string };
  if (payload.error) throw new Error('Distributed cache command failed');
  if (payload.result == null) return null;
  try { return JSON.parse(payload.result) as T; } catch { throw new Error('Invalid distributed cache value'); }
}

/** Deletes a key only from the configured shared Redis store. */
export async function cacheDeleteStrict(key: string): Promise<void> {
  const cfg = redisConfig();
  if (!cfg) throw new Error('Shared Redis is not configured');
  const response = await redisFetch(cfg.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(['DEL', key]),
    cache: 'no-store',
    signal: AbortSignal.timeout(1500),
  });
  if (!response.ok) throw new Error('Distributed cache unavailable');
  const payload = (await response.json()) as { error?: string };
  if (payload.error) throw new Error('Distributed cache command failed');
}

/** Stores a required distributed value; unlike best-effort cache writes, Redis errors are surfaced. */
export async function cacheSetJsonStrict(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const safeTtl = Math.max(1, Math.floor(ttlSeconds));
  const cfg = redisConfig();
  if (cfg) {
    const response = await redisFetch(cfg.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(['SET', key, JSON.stringify(value), 'EX', safeTtl]),
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) throw new Error('Distributed cache unavailable');
    const payload = (await response.json()) as { result?: string; error?: string };
    if (payload.error || payload.result !== 'OK') throw new Error('Distributed cache write failed');
    return;
  }
  const now = Date.now();
  pruneMemoryCache(now);
  memCache.set(key, { value, expiresAt: now + safeTtl * 1000 });
}

/**
 * Atomically claims a cache key. Redis uses SET NX across instances; the memory
 * implementation is synchronous within one isolate and is only a single-instance fallback.
 */
export async function cacheSetJsonIfAbsent(key: string, value: unknown, ttlSeconds: number): Promise<boolean> {
  const safeTtl = Math.max(1, Math.floor(ttlSeconds));
  if (redisConfig()) return redisSetIfAbsent(key, value, safeTtl);
  const now = Date.now();
  const existing = memCache.get(key);
  if (existing && existing.expiresAt > now) return false;
  pruneMemoryCache(now);
  memCache.set(key, { value, expiresAt: now + safeTtl * 1000 });
  return true;
}

/** Deletes a key from Redis and local memory fallback. */
export async function cacheDelete(key: string): Promise<void> {
  memCache.delete(key);
  if (redisConfig()) await redisCommand(['DEL', key]);
}

/** Increments a distributed fixed-window counter; returns current count within window. */
export async function incrWindow(key: string, windowMs: number): Promise<number> {
  const safeMs = Math.max(1000, Math.floor(windowMs));
  if (redisConfig()) {
    const results = await redisPipeline<Array<{ result?: number }>>([
      ['INCR', key],
      ['PEXPIRE', key, safeMs, 'NX'],
    ]);
    const count = fixedWindowCount(results);
    if (count !== null) return count;
    throw new Error('Distributed rate limiter unavailable');
  }

  const now = Date.now();
  if (memCounters.size > 5_000) {
    for (const [key, value] of memCounters.entries()) if (value.expiresAt <= now) memCounters.delete(key);
  }
  const current = memCounters.get(key);
  if (!current || current.expiresAt <= now) {
    memCounters.set(key, { count: 1, expiresAt: now + safeMs });
    return 1;
  }
  current.count += 1;
  return current.count;
}

/** Atomically replace a pending claim only while its owner token still matches. */
export async function cacheSetJsonIfTokenStrict(key: string, token: string, value: unknown, ttlSeconds: number): Promise<boolean> {
  const cfg = redisConfig();
  if (!cfg) throw new Error('Shared Redis is not configured');
  const script = idempotencyClaimSetScript;
  const response = await redisFetch(cfg.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(['EVAL', script, '1', key, token, JSON.stringify(value), String(Math.max(1, Math.floor(ttlSeconds)))]),
    cache: 'no-store',
    signal: AbortSignal.timeout(1500),
  });
  if (!response.ok) throw new Error('Distributed cache unavailable');
  const payload = (await response.json()) as { result?: string | number; error?: string };
  if (payload.error) throw new Error('Distributed cache command failed');
  return payload.result === 'OK';
}

/** Atomically delete a pending claim only while its owner token still matches. */
export async function cacheDeleteIfTokenStrict(key: string, token: string): Promise<boolean> {
  const cfg = redisConfig();
  if (!cfg) throw new Error('Shared Redis is not configured');
  const script = idempotencyClaimDeleteScript;
  const response = await redisFetch(cfg.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(['EVAL', script, '1', key, token]),
    cache: 'no-store',
    signal: AbortSignal.timeout(1500),
  });
  if (!response.ok) throw new Error('Distributed cache unavailable');
  const payload = (await response.json()) as { result?: number; error?: string };
  if (payload.error) throw new Error('Distributed cache command failed');
  return payload.result === 1;
}
