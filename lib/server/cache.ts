import 'server-only';

import { fixedWindowCount } from '@/lib/server/fixed-window-result.mjs';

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

/** Reports whether the configured shared cache is reachable without leaking credentials. */
export async function getCacheHealth(): Promise<'connected' | 'unavailable' | 'memory'> {
  if (!redisConfig()) return 'memory';
  const response = await redisCommand<string>(['PING']);
  return response === 'PONG' ? 'connected' : 'unavailable';
}

async function redisCommand<T = unknown>(command: (string | number)[]): Promise<T | null> {
  const cfg = redisConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(cfg.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { result?: T; error?: string };
    if (body?.error) return null;
    return body?.result ?? null;
  } catch {
    return null;
  }
}

async function redisPipeline<T = unknown[]>(commands: (string | number)[][]): Promise<T | null> {
  const cfg = redisConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(`${cfg.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(commands),
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function pruneMemoryCache(now = Date.now()) {
  if (memCache.size <= 2_000) return;
  for (const [k, entry] of memCache.entries()) {
    if (entry.expiresAt <= now) memCache.delete(k);
  }
}

/** Reads a JSON value from Redis (when configured) with in-memory fallback. */
export async function cacheGetJson<T>(key: string): Promise<T | null> {
  const now = Date.now();
  if (redisConfig()) {
    const raw = await redisCommand<string | null>(['GET', key]);
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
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
  if (redisConfig()) {
    await redisCommand(['SET', key, JSON.stringify(value), 'EX', safeTtl]);
  }
}

/** Deletes a key from Redis and local memory fallback. */
export async function cacheDelete(key: string): Promise<void> {
  memCache.delete(key);
  if (redisConfig()) {
    await redisCommand(['DEL', key]);
  }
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
    // A configured distributed limiter must never silently degrade to per-instance limits.
    throw new Error('Distributed rate limiter unavailable');
  }

  const now = Date.now();
  if (memCounters.size > 5_000) {
    for (const [k, v] of memCounters.entries()) {
      if (v.expiresAt <= now) memCounters.delete(k);
    }
  }
  const cur = memCounters.get(key);
  if (!cur || cur.expiresAt <= now) {
    memCounters.set(key, { count: 1, expiresAt: now + safeMs });
    return 1;
  }
  cur.count += 1;
  return cur.count;
}
