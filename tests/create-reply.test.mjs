import test from 'node:test';
import assert from 'node:assert/strict';
import { createReplyWithinLimit } from '../lib/community/create-reply.mjs';

function makeTx(recentCount) {
  const calls = [];
  return {
    calls,
    tx: {
      async $queryRaw(strings, ...values) {
        calls.push({ kind: 'lock', sql: strings.join('?'), values });
        return [{ locked: true }];
      },
      discussionReply: {
        async count(args) {
          calls.push({ kind: 'count', args });
          return recentCount;
        },
        async create(args) {
          calls.push({ kind: 'create', args });
          return { id: 'reply-1' };
        },
      },
      discussion: {
        async update(args) {
          calls.push({ kind: 'activity', args });
          return { id: 'discussion-1' };
        },
      },
    },
  };
}

const input = {
  discussionId: 'discussion-1',
  authorId: 'student-1',
  body: 'Here is a useful answer.',
};

test('serializes per-author reply quota before creating and touching the thread', async () => {
  const { tx, calls } = makeTx(19);
  const now = new Date('2026-12-26T12:00:00.000Z');
  const result = await createReplyWithinLimit(tx, { ...input, now });

  assert.deepEqual(result, { id: 'reply-1' });
  assert.deepEqual(calls.map(call => call.kind), ['lock', 'count', 'create', 'activity']);
  assert.match(calls[0].sql, /pg_advisory_xact_lock/);
  assert.deepEqual(calls[0].values, ['discussion-reply-author:student-1']);
  assert.deepEqual(calls[1].args.where, {
    authorId: 'student-1',
    createdAt: { gte: new Date('2026-12-26T11:50:00.000Z') },
  });
  assert.equal(calls[2].args.data.discussionId, 'discussion-1');
  assert.equal(calls[3].args.data.lastActivityAt, now);
});

test('rejects at the reply quota without creating or touching the discussion', async () => {
  const { tx, calls } = makeTx(20);
  const result = await createReplyWithinLimit(tx, input);

  assert.equal(result, null);
  assert.deepEqual(calls.map(call => call.kind), ['lock', 'count']);
});
