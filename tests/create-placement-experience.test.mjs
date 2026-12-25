import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlacementExperience } from '../lib/careers/create-placement-experience.mjs';

function makeTx(recentCount = 0, existingCompany = null) {
  const calls = [];
  return {
    calls,
    tx: {
      $queryRaw: async (strings, ...values) => { calls.push(['lock', strings.join('?'), values]); },
      placementExperience: {
        count: async args => { calls.push(['count', args]); return recentCount; },
        create: async args => { calls.push(['experience', args]); return { id: 'experience-1' }; },
      },
      company: {
        findFirst: async args => { calls.push(['findCompany', args]); return existingCompany; },
        create: async args => { calls.push(['createCompany', args]); return { id: 'company-1' }; },
      },
    },
  };
}
const input = {
  authorId: 'student-1',
  company: 'Example Corp',
  experience: { title: 'Software Engineer Intern', content: 'A'.repeat(100) },
  now: new Date('2026-12-25T10:00:00.000Z'),
};

test('experience creation serializes quota before company lookup and insert', async () => {
  const { tx, calls } = makeTx();
  const result = await createPlacementExperience(tx, input);
  assert.equal(result.kind, 'created');
  assert.deepEqual(calls.map(call => call[0]), ['lock', 'count', 'lock', 'findCompany', 'createCompany', 'experience']);
  assert.equal(calls[0][2][0], 'placement-experience-author:student-1');
  assert.equal(calls[2][2][0], 'placement-company:example corp');
});

test('existing company is reused instead of creating a duplicate', async () => {
  const { tx, calls } = makeTx(0, { id: 'existing-company' });
  await createPlacementExperience(tx, input);
  assert.equal(calls.some(call => call[0] === 'createCompany'), false);
  assert.equal(calls.at(-1)[1].data.companyId, 'existing-company');
});

test('hourly submission quota rejects without company or experience writes', async () => {
  const { tx, calls } = makeTx(3);
  const result = await createPlacementExperience(tx, input);
  assert.deepEqual(result, { kind: 'limited' });
  assert.deepEqual(calls.map(call => call[0]), ['lock', 'count']);
});
