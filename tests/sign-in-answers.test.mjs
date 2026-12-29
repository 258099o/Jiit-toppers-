import test from 'node:test';
import assert from 'node:assert/strict';
import { answered } from '../lib/auth/answered.mjs';

test('a refused sign-in is an answer, and an outage is not', async () => {
  const refusal = status => Object.assign(new Error('refused'), { error: { status } });
  for (const status of [400, 403, 429]) assert.deepEqual(await answered(Promise.reject(refusal(status))), { data: null, error: { status } });
  await assert.rejects(answered(Promise.reject(refusal(503))), /refused/);
  await assert.rejects(answered(Promise.reject(new TypeError('Failed to fetch'))), /Failed to fetch/);
  const fine = { data: { success: true }, error: null };
  assert.equal(await answered(Promise.resolve(fine)), fine);
});
