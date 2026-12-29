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

test('private records are only reached through the student-scoped database client', () => {
  // These reads are meant to cross students: sharing with a batch, free rooms, vote totals and announcements.
  const shared = {
    'app/api/timetable/batch/route.ts': 'batchTimetable.findMany',
    'app/api/vault/votes/route.ts': 'vaultVote.count',
    'lib/server/vault-index.ts': 'vaultVote.groupBy',
    'lib/community/vote-totals.ts': 'vaultVote.groupBy',
    'lib/server/admin-content.ts': 'userPreference.findMany notification.createMany',
    'lib/server/rooms.ts': 'roomShare.findMany',
  };
  const tables = 'academicTerm|studentSubject|academicImport|gradeRecord|attendanceSnapshot|notification|userPreference|jobApplication|resumeVersion|userSyncItem|roomShare|batchTimetable|vaultVote';
  const direct = new RegExp(`\\bprisma\\s*\\.((?:${tables})\\.\\w+)`, 'g');
  const found = [];
  for (const root of ['app', 'lib', 'components']) {
    for (const file of fs.readdirSync(path.join(process.cwd(), root), { recursive: true })) {
      const name = path.join(root, String(file)).split(path.sep).join('/');
      if (!/\.(ts|tsx|mjs)$/.test(name)) continue;
      for (const [, call] of fs.readFileSync(path.join(process.cwd(), name), 'utf8').matchAll(direct)) {
        if (!(shared[name] ?? '').split(' ').includes(call)) found.push(`${name}: ${call}`);
      }
    }
  }
  assert.deepEqual(found, [], 'use studentDb(userId) or asStudent(userId, …) from lib/db/as-student.ts');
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
