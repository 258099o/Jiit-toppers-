import 'server-only';

import { randomUUID } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { cacheDeleteIfTokenStrict, cacheGetJsonStrict, cacheSetJsonIfAbsent, cacheSetJsonIfTokenStrict, getCacheDriver } from '@/lib/server/cache';
import { isValidIdempotencyKey } from '@/lib/resources/submission.mjs';
import { fingerprintRequestBody } from './idempotency-fingerprint.mjs';

const REPLAY_TTL_SECONDS = 600;
const LOCK_TTL_SECONDS = 300;

type StoredIdempotency =
  | { state: 'PENDING'; requestHash: string; token: string }
  | { state: 'DONE'; requestHash: string; status: number; body: unknown };

function response(body: unknown, status: number, headers: Record<string, string> = {}) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store, max-age=0', ...headers },
  });
}

/**
 * Wraps a mutating route handler with atomic Idempotency-Key claim/replay.
 * Reusing a key with a different body is rejected; concurrent identical requests
 * cannot both enter the handler when shared Redis is configured.
 */
export async function withIdempotency(
  request: NextRequest,
  actorKey: string,
  handler: () => Promise<NextResponse>,
): Promise<NextResponse> {
  const rawKey = request.headers.get('idempotency-key')?.trim();
  if (!rawKey) return handler();
  if (!isValidIdempotencyKey(rawKey, 128)) return response({ error: 'INVALID_IDEMPOTENCY_KEY' }, 400);

  if (getCacheDriver() !== 'redis') return response({ error: 'IDEMPOTENCY_REQUIRES_SHARED_REDIS' }, 503);

  let requestHash: string;
  try {
    requestHash = fingerprintRequestBody(await request.clone().arrayBuffer());
  } catch {
    return response({ error: 'INVALID_REQUEST_BODY' }, 400);
  }

  const cacheKey = `idemp:${actorKey}:${request.method}:${request.nextUrl.pathname}:${rawKey}`;
  const claimToken = randomUUID();
  let claimed = false;
  try {
    const existing = await cacheGetJsonStrict<StoredIdempotency>(cacheKey);
    if (existing) {
      if (existing.requestHash !== requestHash) return response({ error: 'IDEMPOTENCY_KEY_REUSED' }, 409);
      if (existing.state === 'PENDING') return response({ error: 'IDEMPOTENCY_IN_PROGRESS' }, 409);
      return response(existing.body, existing.status, { 'X-Idempotent-Replay': 'true' });
    }

    claimed = await cacheSetJsonIfAbsent(
      cacheKey,
      { state: 'PENDING', requestHash, token: claimToken } satisfies StoredIdempotency,
      LOCK_TTL_SECONDS,
    );
  } catch {
    return response({ error: 'IDEMPOTENCY_STORE_UNAVAILABLE' }, 503);
  }

  if (!claimed) {
    try {
      const raced = await cacheGetJsonStrict<StoredIdempotency>(cacheKey);
      if (raced?.requestHash !== requestHash) return response({ error: 'IDEMPOTENCY_KEY_REUSED' }, 409);
      if (raced.state === 'DONE') {
        return response(raced.body, raced.status, { 'X-Idempotent-Replay': 'true' });
      }
      return response({ error: 'IDEMPOTENCY_IN_PROGRESS' }, 409);
    } catch {
      return response({ error: 'IDEMPOTENCY_STORE_UNAVAILABLE' }, 503);
    }
  }

  let result: NextResponse;
  try {
    result = await handler();
  } catch (error) {
    await cacheDeleteIfTokenStrict(cacheKey, claimToken).catch(() => undefined);
    throw error;
  }

  try {
    if (result.status < 500) {
      const body = await result.clone().json().catch(() => undefined);
      if (body !== undefined) {
        const stored = await cacheSetJsonIfTokenStrict(
          cacheKey,
          claimToken,
          { state: 'DONE', requestHash, status: result.status, body } satisfies StoredIdempotency,
          REPLAY_TTL_SECONDS,
        );
        if (!stored) return response({ error: 'IDEMPOTENCY_CLAIM_EXPIRED' }, 503);
      } else {
        await cacheDeleteIfTokenStrict(cacheKey, claimToken);
      }
    } else {
      await cacheDeleteIfTokenStrict(cacheKey, claimToken);
    }
  } catch {
    // Keep the PENDING claim until its short TTL so retries cannot duplicate a
    // mutation whose response could not be durably recorded.
    return response({ error: 'IDEMPOTENCY_STORE_UNAVAILABLE' }, 503);
  }
  return result;
}
