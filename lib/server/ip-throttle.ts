import 'server-only';

import type { NextRequest } from 'next/server';
import { incrWindow } from '@/lib/server/cache';

/**
 * Uses Upstash Redis when configured (`UPSTASH_REDIS_REST_URL` +
 * `UPSTASH_REDIS_REST_TOKEN`). Per-instance memory is used only when Redis is not
 * configured; configured Redis failures are handled fail-closed by allowAsync.
 */
const buckets = globalThis.__jtRateBuckets ?? new Map<string, number[]>();

declare global {
  var __jtRateBuckets: Map<string, number[]> | undefined;
}

if (!globalThis.__jtRateBuckets) globalThis.__jtRateBuckets = buckets;

export function clientIp(request: NextRequest) {
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  // When a trusted reverse proxy appends to X-Forwarded-For, the right-most
  // value is the address it observed; the left-most value can be client-forged.
  const forwarded = request.headers.get('x-forwarded-for');
  const chain = forwarded?.split(',').map(value => value.trim()).filter(Boolean) ?? [];
  return chain.at(-1) ?? 'unknown';
}

export function allow(scope: string, request: NextRequest, max: number, windowMs: number) {
  const key = `${scope}:${clientIp(request)}`;
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter(time => now - time < windowMs);
  if (hits.length >= max) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5_000) {
    for (const [bucketKey, times] of buckets) if (!times.some(time => now - time < windowMs)) buckets.delete(bucketKey);
  }
  return true;
}

/** Distributed rate limit using Redis fixed-window INCR/PEXPIRE when available. */
export async function allowAsync(scope: string, request: NextRequest, max: number, windowMs: number) {
  const key = `rl:${scope}:${clientIp(request)}`;
  try {
    const count = await incrWindow(key, windowMs);
    return count <= max;
  } catch {
    // Fail closed rather than accepting traffic without a distributed limit.
    return false;
  }
}
