import test from 'node:test';
import assert from 'node:assert/strict';
import { createWithinUserQuota } from '../lib/academic/create-within-user-quota.mjs';

function makeTx(existing) {
  const calls = [];
  return {
    calls,
    tx: {
      async $queryRaw(strings, ...values) {
        calls.push({ kind: 'lock', sql: strings.join('?'), values });
        return [{ locked: true }];
      },
    },
  };
}

test('serializes a quota check before creating the record', async () => {
  const { tx, calls } = makeTx(2);
  const result = await createWithinUserQuota(tx, {
    lockKey: 'quota:user-1',
    count: async () => { calls.push({ kind: 'count' }); return 2; },
    limit: 3,
    create: async () => { calls.push({ kind: 'create' }); return { id: 'created' }; },
  });
  assert.deepEqual(result, { id: 'created' });
  assert.deepEqual(calls.map(call => call.kind), ['lock', 'count', 'create']);
  assert.deepEqual(calls[0].values, ['quota:user-1']);
});

test('does not create when the serialized quota is exhausted', async () => {
  const { tx, calls } = makeTx(3);
  const result = await createWithinUserQuota(tx, {
    lockKey: 'quota:user-1',
    count: async () => { calls.push({ kind: 'count' }); return 3; },
    limit: 3,
    create: async () => { calls.push({ kind: 'create' }); return { id: 'unexpected' }; },
  });
  assert.equal(result, null);
  assert.deepEqual(calls.map(call => call.kind), ['lock', 'count']);
});
