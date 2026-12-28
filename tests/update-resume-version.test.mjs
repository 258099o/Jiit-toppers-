import test from 'node:test';
import assert from 'node:assert/strict';
import { updateResumeVersion } from '../lib/careers/update-resume-version.mjs';

function makeTx({ owned = true } = {}) {
  const calls = [];
  return {
    calls,
    async $queryRaw(strings, ...values) {
      calls.push({ kind: 'lock', sql: strings.join('?'), values });
      return [];
    },
    resumeVersion: {
      async findFirst(args) {
        calls.push({ kind: 'findOwned', args });
        return owned ? { id: 'resume-1' } : null;
      },
      async updateMany(args) {
        calls.push({ kind: 'demote', args });
        return { count: 1 };
      },
      async update(args) {
        calls.push({ kind: 'update', args });
        return { id: 'resume-1', isPrimary: args.data.isPrimary ?? false };
      },
    },
  };
}

test('primary changes lock the same user namespace used by resume creation', async () => {
  const tx = makeTx();
  const result = await updateResumeVersion(tx, {
    userId: 'student-1',
    resumeId: 'resume-1',
    data: { isPrimary: true },
    select: { id: true },
  });
  assert.equal(result.id, 'resume-1');
  assert.deepEqual(tx.calls.map(call => call.kind), ['lock', 'findOwned', 'demote', 'update']);
  assert.deepEqual(tx.calls[0].values, ['resume-version:student-1']);
  assert.deepEqual(tx.calls[2].args.where, { userId: 'student-1', isPrimary: true });
});

test('ordinary resume edits avoid primary-selection writes', async () => {
  const tx = makeTx();
  await updateResumeVersion(tx, {
    userId: 'student-1',
    resumeId: 'resume-1',
    data: { notes: 'Backend version' },
    select: { id: true },
  });
  assert.deepEqual(tx.calls.map(call => call.kind), ['findOwned', 'update']);
});

test('resume updates cannot affect another user resume', async () => {
  const tx = makeTx({ owned: false });
  const result = await updateResumeVersion(tx, {
    userId: 'student-1',
    resumeId: 'someone-elses-resume',
    data: { isPrimary: true },
    select: { id: true },
  });
  assert.equal(result, null);
  assert.deepEqual(tx.calls.map(call => call.kind), ['lock', 'findOwned']);
});
