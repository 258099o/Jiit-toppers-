import 'server-only';

import { NextResponse, type NextRequest } from 'next/server';
import { hitWindow } from '@/lib/server/cache';
import { clientIpFromHeaders } from '@/lib/server/client-ip.mjs';
import { retryMessage, secondsToWait } from '@/lib/server/rate-limit-core.mjs';

/**
 * Fixed-window limits, shared across instances when Upstash Redis is configured
 * (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`), and kept in each
 * instance's memory otherwise. A configured Redis that fails refuses requests.
 *
 * A hostel can share one address. Signed-in routes should use `guard`, which
 * limits the account; use `limitAddress` alone only where nobody is signed in.
 */

export function clientIp(request: NextRequest) {
  return clientIpFromHeaders(request.headers);
}

/** The answer when a limit is hit: a plain message, and `Retry-After` for clients that wait by themselves. */
export function tooManyRequests(seconds: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json(
    { error: 'RATE_LIMITED', message: retryMessage(seconds), ...extra },
    { status: 429, headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Retry-After': String(seconds) } },
  );
}

/** Counts one hit against any key (an account, an email). Null while within the limit. */
export async function limitKey(scope: string, key: string, max: number, windowMs: number, extra?: Record<string, unknown>) {
  const wait = await secondsToWait(hitWindow, `rl:${scope}:${key}`, max, windowMs);
  return wait ? tooManyRequests(wait, extra) : null;
}

/** Counts one hit against the caller's address. Null while within the limit. */
export function limitAddress(scope: string, request: NextRequest, max: number, windowMs: number, extra?: Record<string, unknown>) {
  return limitKey(scope, clientIp(request), max, windowMs, extra);
}

/** Like `limitAddress`, for addresses a browser opens as a page: answers in words, not JSON. */
export async function limitPageVisit(scope: string, request: NextRequest, max: number, windowMs: number) {
  const wait = await secondsToWait(hitWindow, `rl:${scope}:${clientIp(request)}`, max, windowMs);
  return wait
    ? new NextResponse(retryMessage(wait), { status: 429, headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': String(wait) } })
    : null;
}

/** Counts one hit against a signed-in account, whatever network it is on. Null while within the limit. */
export function limitAccount(scope: string, userId: string, max: number, windowMs: number, extra?: Record<string, unknown>) {
  return limitKey(scope, `user:${userId}`, max, windowMs, extra);
}

/**
 * For routes open to everyone: an account has its own limit, and signed-out
 * visitors at one address share `visitors`. Check `limitAddress` first, before
 * looking up who is calling.
 */
export function limitCaller(
  scope: string, request: NextRequest, userId: string | null | undefined,
  limits: { account: number; visitors: number; windowMs: number }, extra?: Record<string, unknown>,
) {
  return userId
    ? limitAccount(scope, userId, limits.account, limits.windowMs, extra)
    : limitAddress(`${scope}:visitor`, request, limits.visitors, limits.windowMs, extra);
}
