import 'server-only';

import { NextResponse, type NextRequest } from 'next/server';
import type { ZodType } from 'zod';
import { requireAppUser, type AppUserSummary } from '@/lib/auth/current-user';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';

/** Private JSON response: never cached by browsers or shared caches. */
export function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
}

/** Cookie-authenticated mutations must originate from this exact site. */
export function sameOrigin(request: NextRequest) {
  return request.headers.get('origin') === request.nextUrl.origin;
}

type Guarded =
  | { ok: true; user: AppUserSummary }
  | { ok: false; response: NextResponse };

/** Authenticates the caller and enforces same-origin for mutating methods. */
export async function guard(request: NextRequest, options: { mutate?: boolean; role?: 'ADMIN' | 'MODERATOR' } = {}): Promise<Guarded> {
  if (options.mutate && !sameOrigin(request)) {
    return { ok: false, response: jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403) };
  }
  const auth = await requireAppUser();
  if (!auth.ok) return { ok: false, response: jsonNoStore({ error: auth.code }, auth.status) };
  if (options.role === 'ADMIN' && auth.user.role !== 'ADMIN') {
    return { ok: false, response: jsonNoStore({ error: 'FORBIDDEN' }, 403) };
  }
  if (options.role === 'MODERATOR' && auth.user.role !== 'ADMIN' && auth.user.role !== 'MODERATOR') {
    return { ok: false, response: jsonNoStore({ error: 'FORBIDDEN' }, 403) };
  }
  return { ok: true, user: auth.user };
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
