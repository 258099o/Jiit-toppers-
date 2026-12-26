import test from 'node:test';
import assert from 'node:assert/strict';
import { approveTeacherCabin } from '../lib/rooms/approve-cabin.mjs';

function transactionDouble({ updateError } = {}) {
  const calls = [];
  return {
    calls,
    async $queryRaw(strings, ...values) {
      calls.push({ operation: 'lock', sql: strings.join('?'), values });
      return [];
    },
    teacherCabin: {
      async update(args) {
        calls.push({ operation: 'approve', args });
        if (updateError) throw updateError;
        return { campus: '62', teacherKey: 'akanksha-sharma' };
      },
      async updateMany(args) {
        calls.push({ operation: 'retire-previous', args });
        return { count: 1 };
      },
    },
  };
}

test('locks a teacher key before approving and retiring the previous approved cabin', async () => {
  const tx = transactionDouble();
  const reviewedAt = new Date('2026-12-25T18:00:00.000Z');

  await approveTeacherCabin(tx, {
    id: 'suggestion-2',
    campus: '62',
    teacherKey: 'akanksha-sharma',
    reviewerId: 'moderator-1',
    reviewedAt,
  });

  assert.deepEqual(tx.calls.map(call => call.operation), ['lock', 'approve', 'retire-previous']);
  assert.match(tx.calls[0].sql, /pg_advisory_xact_lock/);
  assert.deepEqual(tx.calls[0].values, ['teacher-cabin:62:akanksha-sharma']);
  assert.equal(tx.calls[1].args.data.status, 'APPROVED');
  assert.equal(tx.calls[1].args.data.reviewedById, 'moderator-1');
  assert.equal(tx.calls[1].args.data.reviewedAt, reviewedAt);
  assert.deepEqual(tx.calls[2].args.where, {
    campus: '62',
    teacherKey: 'akanksha-sharma',
    status: 'APPROVED',
    id: { not: 'suggestion-2' },
  });
  assert.equal(tx.calls[2].args.data.status, 'REMOVED');
});

test('does not retire an existing cabin if approving the new suggestion fails', async () => {
  const tx = transactionDouble({ updateError: new Error('missing suggestion') });
  await assert.rejects(() => approveTeacherCabin(tx, {
    id: 'missing',
    campus: '62',
    teacherKey: 'akanksha-sharma',
    reviewerId: 'moderator-1',
  }), /missing suggestion/);
  assert.deepEqual(tx.calls.map(call => call.operation), ['lock', 'approve']);
});
