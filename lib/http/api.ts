import 'server-only';

import { NextResponse, type NextRequest } from 'next/server';
import type { ZodType } from 'zod';
import { requireAppUser, type AppUserSummary } from '@/lib/auth/current-user';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';
import { getOrCreateRequestId, logStructured, recordRouteLatency } from '@/lib/observability/telemetry.mjs';
import { reportServerError } from '@/lib/observability/error-reporter';
import { allowAsync } from '@/lib/server/ip-throttle';

export class ApiTimeoutError extends Error {
  constructor(label = 'operation', timeoutMs = 8000) {
    super(`${label} timed out after ${timeoutMs}ms`);
    this.name = 'ApiTimeoutError';
  }
}

/** Bounds an async operation with a hard timeout so slow dependencies fail fast. */
export async function withTimeout<T>(promise: Promise<T>, timeoutMs = 8000, label = 'operation'): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return promise;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new ApiTimeoutError(label, timeoutMs)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Private JSON response: never cached by browsers or shared caches. */
export function jsonNoStore(body: unknown, status = 200, requestId?: string) {
  const headers: Record<string, string> = { 'Cache-Control': 'private, no-store, max-age=0' };
  if (requestId) headers['x-request-id'] = requestId;
  return NextResponse.json(body, { status, headers });
}

/** Cookie-authenticated mutations must originate from this exact site. */
export function sameOrigin(request: NextRequest) {
  return request.headers.get('origin') === request.nextUrl.origin;
}

type Guarded =
  | { ok: true; user: AppUserSummary }
  | { ok: false; response: NextResponse };

/**
 * Authenticates the caller, enforces same-origin for mutating methods,
 * applies RBAC, and enforces distributed per-IP rate limiting across guarded routes.
 */
export async function guard(
  request: NextRequest,
  options: { mutate?: boolean; role?: 'ADMIN' | 'MODERATOR'; rateLimit?: { max: number; windowMs: number } | false; beforeSecondStep?: boolean } = {},
): Promise<Guarded> {
  if (options.mutate && !sameOrigin(request)) {
    return { ok: false, response: jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403) };
  }

  if (options.rateLimit !== false) {
    const limit = options.rateLimit ?? (options.mutate ? { max: 60, windowMs: 60_000 } : { max: 180, windowMs: 60_000 });
    const scope = `guard:${request.method}:${request.nextUrl.pathname}`;
    if (!(await allowAsync(scope, request, limit.max, limit.windowMs))) {
      return { ok: false, response: jsonNoStore({ error: 'RATE_LIMITED' }, 429) };
    }
  }

  const auth = await requireAppUser({ beforeSecondStep: options.beforeSecondStep });
  if (!auth.ok) return { ok: false, response: jsonNoStore({ error: auth.code }, auth.status) };
  if (options.role === 'ADMIN' && auth.user.role !== 'ADMIN') {
    return { ok: false, response: jsonNoStore({ error: 'FORBIDDEN' }, 403) };
  }
  if (options.role === 'MODERATOR' && auth.user.role !== 'ADMIN' && auth.user.role !== 'MODERATOR') {
    return { ok: false, response: jsonNoStore({ error: 'FORBIDDEN' }, 403) };
  }
  return { ok: true, user: auth.user };
}

/** Records duration into the rolling P95 tracker and emits structured error logs for 5xx responses. */
export async function trackApiTiming<T extends NextResponse>(
  route: string,
  request: NextRequest,
  fn: () => Promise<T>,
): Promise<T> {
  const start = performance.now();
  const requestId = getOrCreateRequestId(request.headers);
  try {
    const response = await fn();
    const durationMs = performance.now() - start;
    recordRouteLatency(route, durationMs, response.status);
    if (requestId) response.headers.set('x-request-id', requestId);
    if (response.status >= 500) {
      logStructured({ level: 'error', event: 'api.error_response', route, status: response.status, durationMs, requestId });
    }
    return response;
  } catch (error) {
    const durationMs = performance.now() - start;
    const isTimeout = error instanceof ApiTimeoutError;
    const status = isTimeout ? 504 : 500;
    recordRouteLatency(route, durationMs, status);
    await reportServerError({
      source: isTimeout ? 'api.timeout' : 'api.unhandled_exception',
      error,
      requestId,
      path: route,
      method: request.method,
    });
    if (isTimeout) {
      return jsonNoStore({ error: 'GATEWAY_TIMEOUT' }, 504, requestId) as T;
    }
    throw error;
  }
}

type Parsed<T> = { ok: true; data: T } | { ok: false; response: NextResponse };

/** Reads a size-bounded JSON body and validates it with a strict Zod schema. */
export async function parseBody<T>(request: NextRequest, schema: ZodType<T>, maxBytes = 32_000, errorCode = 'INVALID_REQUEST'): Promise<Parsed<T>> {
  const bounded = await readJsonBounded(request, maxBytes);
  if (!bounded.ok) {
    return {
      ok: false,
      response: jsonNoStore(
        { error: bounded.reason === 'TOO_LARGE' ? 'REQUEST_TOO_LARGE' : 'INVALID_JSON' },
        bounded.reason === 'TOO_LARGE' ? 413 : 400,
      ),
    };
  }
  const parsed = schema.safeParse(bounded.value);
  if (!parsed.success) {
    return { ok: false, response: jsonNoStore({ error: errorCode, issues: parsed.error.issues.slice(0, 5).map(issue => ({ path: issue.path.join('.'), message: issue.message })) }, 400) };
  }
  return { ok: true, data: parsed.data };
}

export function databaseUnavailable() {
  return jsonNoStore({ error: 'DATABASE_UNAVAILABLE' }, 503);
}

/** Prisma "record to update/delete not found". */
export function isRecordNotFound(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'P2025';
}
