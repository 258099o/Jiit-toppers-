import 'server-only';

import type { NextRequest } from 'next/server';

/**
 * Best-effort per-IP throttle for anonymous endpoints. Counters live in this
 * server instance's memory, so limits are per instance; they exist to slow
 * abuse of the portal relay, not as the only line of defence (the portal has
 * its own captcha and lockouts).
 */
const buckets = new Map<string, number[]>();

export function clientIp(request: NextRequest) {
  return request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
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
