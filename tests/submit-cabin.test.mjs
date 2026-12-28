import test from 'node:test';
import assert from 'node:assert/strict';
import { submitTeacherCabin } from '../lib/rooms/submit-cabin.mjs';

function transactionDouble(pendingCount) {
  const calls = [];
  return {
    calls,
    async $queryRaw(strings, ...values) {
      calls.push({ operation: 'lock', sql: strings.join('?'), values });
      return [];
    },
    teacherCabin: {
      async count(args) {
        calls.push({ operation: 'count', args });
        return pendingCount;
      },
      async upsert(args) {
        calls.push({ operation: 'upsert', args });
        return {};
      },
    },
  };
}

const submission = {
  submittedById: 'student-1',
  campus: '62',
  teacherKey: 'akanksha-sharma',
  teacherName: 'Akanksha Sharma',
  cabin: 'FF-12',
  showCredit: false,
};

test('serializes pending-quota check and upsert per student', async () => {
  const tx = transactionDouble(19);
  assert.equal(await submitTeacherCabin(tx, submission), true);
  assert.deepEqual(tx.calls.map(call => call.operation), ['lock', 'count', 'upsert']);
  assert.deepEqual(tx.calls[0].values, ['teacher-cabin-pending:student-1']);
  assert.deepEqual(tx.calls[1].args.where, { submittedById: 'student-1', status: 'PENDING' });
  assert.equal(tx.calls[2].args.create.showCredit, false);
});

test('rejects at the pending quota without writing a suggestion', async () => {
  const tx = transactionDouble(20);
  assert.equal(await submitTeacherCabin(tx, submission), false);
  assert.deepEqual(tx.calls.map(call => call.operation), ['lock', 'count']);
});
