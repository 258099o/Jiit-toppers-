import test from 'node:test';
import assert from 'node:assert/strict';
import { createResumeVersion } from '../lib/careers/create-resume-version.mjs';

function makeTx(count) {
  const calls = [];
  return {
    calls,
    tx: {
      $queryRaw: async (strings, ...values) => { calls.push(['lock', strings.join('?'), values]); },
      resumeVersion: {
        count: async args => { calls.push(['count', args]); return count; },
        updateMany: async args => { calls.push(['updateMany', args]); },
        create: async args => { calls.push(['create', args]); return { id: 'resume-1', ...args.data }; },
      },
    },
  };
}

test('resume creation locks the account before checking quota and inserting', async () => {
  const { tx, calls } = makeTx(2);
  const result = await createResumeVersion(tx, {
    userId: 'student-1',
    data: { title: 'SDE resume', url: 'https://example.com/resume.pdf', isPrimary: false },
    select: { id: true },
  });
  assert.equal(result.id, 'resume-1');
  assert.deepEqual(calls.map(call => call[0]), ['lock', 'count', 'create']);
  assert.equal(calls[0][2][0], 'resume-version:student-1');
  assert.equal(calls[2][1].data.isPrimary, false);
});

test('first resume becomes primary', async () => {
  const { tx, calls } = makeTx(0);
  await createResumeVersion(tx, {
    userId: 'student-1',
    data: { title: 'First', url: 'https://example.com/first.pdf' },
    select: { id: true },
  });
  assert.equal(calls.at(-1)[1].data.isPrimary, true);
});

test('selecting a primary resume demotes existing primary before create', async () => {
  const { tx, calls } = makeTx(1);
  await createResumeVersion(tx, {
    userId: 'student-1',
    data: { title: 'New primary', url: 'https://example.com/new.pdf', isPrimary: true },
    select: { id: true },
  });
  assert.deepEqual(calls.map(call => call[0]), ['lock', 'count', 'updateMany', 'create']);
});

test('resume quota rejects creation without writing', async () => {
  const { tx, calls } = makeTx(30);
  const result = await createResumeVersion(tx, {
    userId: 'student-1',
    data: { title: 'Too many', url: 'https://example.com/too-many.pdf' },
    select: { id: true },
  });
  assert.equal(result, null);
  assert.deepEqual(calls.map(call => call[0]), ['lock', 'count']);
});
