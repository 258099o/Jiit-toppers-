import 'server-only';

import { createHash, randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isValidIdempotencyKey } from '@/lib/resources/submission.mjs';
import { cacheDeleteIfTokenStrict, cacheGetJsonStrict, cacheSetJsonIfAbsent, cacheSetJsonIfTokenStrict, getCacheDriver } from '@/lib/server/cache';
import { runOnce, type IdempotencyStore } from './idempotency-core.mjs';
import { fingerprintRequestBody } from './idempotency-fingerprint.mjs';

function response(body: unknown, status: number, headers: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store, max-age=0', ...headers } });
}

type RedisRecord = { state: 'PENDING'; requestHash: string; token: string } | { state: 'DONE'; requestHash: string; status: number; body: unknown };

const redisStore: IdempotencyStore = {
  claim: (key, claim, ttl) => cacheSetJsonIfAbsent(key, { state: 'PENDING', ...claim } satisfies RedisRecord, ttl),
  read: async key => {
    const record = await cacheGetJsonStrict<RedisRecord>(key);
    return record && { requestHash: record.requestHash, status: record.state === 'DONE' ? record.status : null, body: record.state === 'DONE' ? record.body : null };
  },
  finish: (key, token, answer, ttl) => cacheSetJsonIfTokenStrict(key, token, { state: 'DONE', ...answer } satisfies RedisRecord, ttl),
  release: async (key, token) => { await cacheDeleteIfTokenStrict(key, token); },
};

/** Used when Redis is not set up: every deployment has the database. */
const databaseStore: IdempotencyStore = {
  claim: async (key, { token, requestHash }, ttl) => {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttl * 1000);
    // One statement, so two requests at the same moment cannot both win. Clears a used-up key on the way.
    // The column holds UTC without a zone, so convert: a bare parameter would be read in the database's own zone.
    const claimed = await prisma.$executeRaw`
      INSERT INTO "IdempotencyRecord" ("key", "token", "requestHash", "status", "body", "expiresAt")
      VALUES (${key}, ${token}, ${requestHash}, NULL, NULL, ${expiresAt}::timestamptz AT TIME ZONE 'UTC')
      ON CONFLICT ("key") DO UPDATE
      SET "token" = EXCLUDED."token", "requestHash" = EXCLUDED."requestHash", "status" = NULL, "body" = NULL, "expiresAt" = EXCLUDED."expiresAt"
      WHERE "IdempotencyRecord"."expiresAt" < ${now}::timestamptz AT TIME ZONE 'UTC'`;
    return claimed === 1;
  },
  read: key => prisma.idempotencyRecord.findUnique({ where: { key }, select: { requestHash: true, status: true, body: true } }),
  finish: async (key, token, { status, body }, ttl) => {
    const now = Date.now();
    const saved = await prisma.idempotencyRecord.updateMany({ where: { key, token }, data: { status, body: body as Prisma.InputJsonValue, expiresAt: new Date(now + ttl * 1000) } });
    if (Math.random() < 0.05) await prisma.idempotencyRecord.deleteMany({ where: { expiresAt: { lt: new Date(now) } } });
    return saved.count === 1;
  },
  release: async (key, token) => { await prisma.idempotencyRecord.deleteMany({ where: { key, token } }); },
};

/**
 * Makes a submission safe to retry: the same Idempotency-Key runs once and
 * later copies get the first answer. The key cannot be reused for something else.
 */
export async function withIdempotency(request: NextRequest, actorKey: string, handler: () => Promise<NextResponse>): Promise<NextResponse> {
  const rawKey = request.headers.get('idempotency-key')?.trim();
  if (!rawKey) return handler();
  if (!isValidIdempotencyKey(rawKey, 128)) return response({ error: 'INVALID_IDEMPOTENCY_KEY' }, 400);

  let requestHash: string;
  try {
    requestHash = fingerprintRequestBody(await request.clone().arrayBuffer());
  } catch {
    return response({ error: 'INVALID_REQUEST_BODY' }, 400);
  }

  const redis = getCacheDriver() === 'redis';
  const scope = `${actorKey}:${request.method}:${request.nextUrl.pathname}:${rawKey}`;
  let original: NextResponse | null = null;
  const answer = await runOnce({
    store: redis ? redisStore : databaseStore,
    key: redis ? `idemp:${scope}` : createHash('sha256').update(scope).digest('hex'),
    token: randomUUID(),
    requestHash,
    run: async () => {
      original = await handler();
      return { status: original.status, body: await original.clone().json().catch(() => null) };
    },
  });
  return original ?? response(answer.body, answer.status, answer.replay ? { 'X-Idempotent-Replay': 'true' } : {});
}
