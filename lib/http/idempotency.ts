import 'server-only';

import { NextResponse, type NextRequest } from 'next/server';
import { cacheDelete, cacheGetJson, cacheSetJson } from '@/lib/server/cache';
import { isValidIdempotencyKey } from '@/lib/resources/submission.mjs';

const REPLAY_TTL_SECONDS = 600;
const LOCK_TTL_SECONDS = 30;

type StoredIdempotency =
  | { state: 'PENDING' }
  | { state: 'DONE'; status: number; body: unknown };

/**
 * Wraps a mutating route handler with optional `Idempotency-Key` replay protection.
 * When `Idempotency-Key` header is provided, concurrent duplicate requests receive `409`
 * and completed retries replay the exact stored response for 10 minutes.
 */
export async function withIdempotency(
  request: NextRequest,
  actorKey: string,
  handler: () => Promise<NextResponse>,
): Promise<NextResponse> {
  const rawKey = request.headers.get('idempotency-key')?.trim();
  if (!rawKey) return handler();

  if (!isValidIdempotencyKey(rawKey, 128)) {
    return NextResponse.json(
      { error: 'INVALID_IDEMPOTENCY_KEY' },
      { status: 400, headers: { 'Cache-Control': 'private, no-store, max-age=0' } },
    );
  }

  const cacheKey = `idemp:${actorKey}:${request.method}:${request.nextUrl.pathname}:${rawKey}`;
  const existing = await cacheGetJson<StoredIdempotency>(cacheKey);
  if (existing) {
    if (existing.state === 'PENDING') {
      return NextResponse.json(
        { error: 'IDEMPOTENCY_IN_PROGRESS' },
        { status: 409, headers: { 'Cache-Control': 'private, no-store, max-age=0' } },
      );
    }
    return NextResponse.json(existing.body, {
      status: existing.status,
      headers: {
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Idempotent-Replay': 'true',
      },
    });
  }

  await cacheSetJson(cacheKey, { state: 'PENDING' } satisfies StoredIdempotency, LOCK_TTL_SECONDS);
  try {
    const response = await handler();
    if (response.status < 500) {
      const body = await response.clone().json().catch(() => null);
      if (body !== null) {
        await cacheSetJson(
          cacheKey,
          { state: 'DONE', status: response.status, body } satisfies StoredIdempotency,
          REPLAY_TTL_SECONDS,
        );
      } else {
        await cacheDelete(cacheKey);
      }
    } else {
      await cacheDelete(cacheKey);
    }
    return response;
  } catch (error) {
    await cacheDelete(cacheKey);
    throw error;
  }
}
