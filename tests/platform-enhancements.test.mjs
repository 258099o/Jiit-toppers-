import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { hashSecretArgon2id, verifySecretArgon2id } from '../lib/auth/crypto-hardening.mjs';
import { getNextClassAdvice } from '../lib/academics/next-class-advice.mjs';
import { signWebhookPayload, verifyWebhookSignature } from '../lib/http/webhook-verify.mjs';
import { createMemoryQueue } from '../lib/server/queue-core.mjs';

test('Argon2id hashing produces standard PHC format and verifies in constant time', () => {
  const hash = hashSecretArgon2id('jiit-toppers-recovery-2026');
  assert.match(hash, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
  assert.equal(verifySecretArgon2id('jiit-toppers-recovery-2026', hash), true);
  assert.equal(verifySecretArgon2id('wrong-secret', hash), false);
  assert.equal(verifySecretArgon2id('jiit-toppers-recovery-2026', hash.replace('m=19456', 'm=1024')), false);
  assert.equal(verifySecretArgon2id('jiit-toppers-recovery-2026', 'not-a-hash'), false);
});

test('Background queue deduplicates idempotency keys, retries failures, and moves exhausted jobs to DLQ', async () => {
  const q = createMemoryQueue();
  const first = q.enqueue({ type: 'cache.invalidate', payload: { prefix: 'search:' }, idempotencyKey: 'evt-1' });
  const dup = q.enqueue({ type: 'cache.invalidate', payload: { prefix: 'search:' }, idempotencyKey: 'evt-1' });
  assert.equal(first.queued, true);
  assert.equal(dup.queued, false);
  assert.equal(dup.duplicate, true);

  let attempts = 0;
  q.enqueue({ type: 'flaky.job', payload: {}, maxAttempts: 2 });

  const r1 = await q.processBatch({
    'cache.invalidate': async () => {},
    'flaky.job': async () => {
      attempts += 1;
      throw new Error('transient');
    },
  });
  assert.equal(r1.processed, 1);
  assert.equal(r1.remaining, 1);

  const r2 = await q.processBatch({
    'flaky.job': async () => {
      attempts += 1;
      throw new Error('permanent');
    },
  });
  assert.equal(attempts, 2);
  assert.equal(r2.failed, 1);
  assert.equal(r2.deadLetterCount, 1);
});

test('Webhook signature verification accepts valid HMAC-SHA256 payloads and rejects tampering or replay', () => {
  const secret = 'test-webhook-secret-32-chars-min';
  const body = JSON.stringify({ eventId: 'evt_1', type: 'ops.heartbeat' });
  const nowSec = 1_766_000_000;
  const header = signWebhookPayload(body, secret, nowSec);

  assert.deepEqual(verifyWebhookSignature({ rawBody: body, signatureHeader: header, secret, nowSec }), {
    ok: true,
    timestamp: nowSec,
  });
  assert.equal(
    verifyWebhookSignature({ rawBody: `${body} `, signatureHeader: header, secret, nowSec }).ok,
    false,
  );
  assert.equal(
    verifyWebhookSignature({ rawBody: body, signatureHeader: header, secret, nowSec: nowSec + 600 }).reason,
    'SIGNATURE_EXPIRED',
  );
});

test('PostgreSQL RLS policy file covers core user-owned tables', () => {
  const rlsSql = fs.readFileSync(path.join(process.cwd(), 'prisma', 'rls.sql'), 'utf8');
  for (const table of ['"User"', '"UserPreference"', '"UserSyncItem"', '"AcademicTerm"', '"GradeRecord"', '"JobApplication"']) {
    assert.match(rlsSql, new RegExp(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`));
  }
});

test('getNextClassAdvice pairs timetable subject with attendance status', () => {
  const subjects = [
    { name: 'Data Structures', held: 20, attended: 18 },
    { name: 'Operating Systems', held: 20, attended: 13 },
  ];

  const safe = getNextClassAdvice({ subject: 'Data Structures', subjects, target: 75 });
  assert.equal(safe?.status, 'safe');
  assert.ok((safe?.canSkip ?? 0) > 0);

  const urgent = getNextClassAdvice({ subject: 'Operating Systems', subjects, target: 75 });
  assert.equal(urgent?.status, 'must_attend');
  assert.ok((urgent?.classesNeeded ?? 0) > 0);

  const missing = getNextClassAdvice({ subject: 'Quantum Computing', subjects, target: 75 });
  assert.equal(missing, null);
});
