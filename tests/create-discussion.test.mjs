import test from 'node:test';
import assert from 'node:assert/strict';
import { createDiscussionWithinLimit } from '../lib/community/create-discussion.mjs';

function makeTx(recentCount) {
  const calls = [];
  return {
    calls,
    tx: {
      async $queryRaw(strings, ...values) {
        calls.push({ kind: 'lock', sql: strings.join('?'), values });
        return [{ locked: true }];
      },
      discussion: {
        async count(args) {
          calls.push({ kind: 'count', args });
          return recentCount;
        },
        async create(args) {
          calls.push({ kind: 'create', args });
          return { id: 'discussion-1' };
        },
      },
    },
  };
}

test('serializes per-author quota checks before discussion creation', async () => {
  const { tx, calls } = makeTx(4);
  const now = new Date('2026-12-25T12:00:00.000Z');
  const result = await createDiscussionWithinLimit(tx, {
    authorId: 'student-1',
    data: { title: 'DBMS help', body: 'How should I prepare?', category: 'QUESTION' },
    now,
  });
  assert.deepEqual(result, { id: 'discussion-1' });
  assert.deepEqual(calls.map(call => call.kind), ['lock', 'count', 'create']);
  assert.match(calls[0].sql, /pg_advisory_xact_lock/);
  assert.deepEqual(calls[0].values, ['discussion-author:student-1']);
  assert.deepEqual(calls[1].args.where, {
    authorId: 'student-1',
    createdAt: { gte: new Date('2026-12-25T11:45:00.000Z') },
  });
  assert.equal(calls[2].args.data.authorId, 'student-1');
});

test('rejects at the author quota without inserting a discussion', async () => {
  const { tx, calls } = makeTx(5);
  const result = await createDiscussionWithinLimit(tx, {
    authorId: 'student-1',
    data: { title: 'DBMS help', body: 'How should I prepare?', category: 'QUESTION' },
  });
  assert.equal(result, null);
  assert.deepEqual(calls.map(call => call.kind), ['lock', 'count']);
});
