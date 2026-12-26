import test from 'node:test';
import assert from 'node:assert/strict';
import { createCommunityReportWithinLimit } from '../lib/community/create-report.mjs';

function makeTx({ exists = true, duplicate = false, recent = 0 } = {}) {
  const calls = [];
  const tx = {
    async $queryRaw(strings, ...values) { calls.push({ kind: 'lock', sql: strings.join('?'), values }); return [{ locked: true }]; },
    discussion: { async findUnique(args) { calls.push({ kind: 'target', args }); return exists ? { id: 'discussion-1' } : null; } },
    discussionReply: { async findUnique(args) { calls.push({ kind: 'target', args }); return exists ? { id: 'reply-1' } : null; } },
    discussionReport: {
      async findFirst(args) { calls.push({ kind: 'duplicate', args }); return duplicate ? { id: 'report-old' } : null; },
      async count(args) { calls.push({ kind: 'count', args }); return recent; },
      async create(args) { calls.push({ kind: 'create', args }); return { id: 'report-1' }; },
    },
  };
  return { tx, calls };
}

const input = { reporterId: 'student-1', targetType: 'DISCUSSION', targetId: 'discussion-1', reason: 'Spam' };

test('serializes report duplicate and rate checks before creation', async () => {
  const { tx, calls } = makeTx({ recent: 9 });
  const now = new Date('2026-12-26T12:00:00.000Z');
  const result = await createCommunityReportWithinLimit(tx, { ...input, now });
  assert.deepEqual(result, { kind: 'created', report: { id: 'report-1' } });
  assert.deepEqual(calls.map(call => call.kind), ['lock', 'target', 'duplicate', 'count', 'create']);
  assert.deepEqual(calls[0].values, ['community-report:student-1']);
  assert.deepEqual(calls[3].args.where.createdAt.gte, new Date('2026-12-26T11:00:00.000Z'));
});

test('returns duplicate without creating a second unresolved report', async () => {
  const { tx, calls } = makeTx({ duplicate: true });
  const result = await createCommunityReportWithinLimit(tx, input);
  assert.deepEqual(result, { kind: 'duplicate' });
  assert.deepEqual(calls.map(call => call.kind), ['lock', 'target', 'duplicate']);
});

test('rejects a missing target without inserting a report', async () => {
  const { tx, calls } = makeTx({ exists: false });
  const result = await createCommunityReportWithinLimit(tx, input);
  assert.deepEqual(result, { kind: 'missing' });
  assert.deepEqual(calls.map(call => call.kind), ['lock', 'target']);
});

test('enforces the per-user report window inside the lock', async () => {
  const { tx, calls } = makeTx({ recent: 10 });
  const result = await createCommunityReportWithinLimit(tx, input);
  assert.deepEqual(result, { kind: 'limited' });
  assert.deepEqual(calls.map(call => call.kind), ['lock', 'target', 'duplicate', 'count']);
});
