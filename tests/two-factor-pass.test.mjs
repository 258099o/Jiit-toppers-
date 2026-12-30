import assert from 'node:assert/strict';
import test from 'node:test';
import { passIsValid, readSetup, signPass, TWO_FACTOR_KEY } from '../lib/auth/two-factor-pass.mjs';
import { SYNC_KEYS } from '../lib/sync/keys.mjs';

const now = Date.UTC(2026, 11, 28);
const mine = { secret: 'a-signing-secret-of-enough-length-1234', userId: 'u1', enrolledAt: '2026-12-01T00:00:00.000Z', now };

test('a pass works only for its account, setup and signing secret, for 12 hours', () => {
  const pass = signPass(mine);
  assert.equal(passIsValid(pass, mine), true);
  assert.equal(passIsValid(pass, { ...mine, now: now + 11 * 3600_000 }), true);
  assert.equal(passIsValid(pass, { ...mine, now: now + 13 * 3600_000 }), false);
  assert.equal(passIsValid(pass, { ...mine, now: now - 5000 }), false);
  assert.equal(passIsValid(pass, { ...mine, userId: 'u2' }), false);
  assert.equal(passIsValid(pass, { ...mine, enrolledAt: '2026-12-02T00:00:00.000Z' }), false);
  assert.equal(passIsValid(pass, { ...mine, secret: 'another' }), false);
});

test('missing, forged and unsigned passes are refused', () => {
  for (const pass of [undefined, '', '1.2', `${now / 1000}.${'A'.repeat(43)}`]) assert.equal(passIsValid(pass, mine), false);
  assert.equal(passIsValid(signPass({ ...mine, secret: '' }), { ...mine, secret: '' }), false);
});

test('a damaged setup is never read as switched off', () => {
  assert.equal(readSetup(undefined), 'off');
  assert.equal(readSetup('{"enabled":false}'), 'off');
  for (const value of ['', '{', '{}', 'null', '{"enabled":true}', '{"enabled":true,"secret":""}']) assert.equal(readSetup(value), 'broken', value);
  assert.equal(readSetup(JSON.stringify({ enabled: true, secret: 'S', enrolledAt: 'x' })).secret, 'S');
});

test('the synced keys a browser may read never include the two-factor secret', () => {
  assert.equal(SYNC_KEYS.includes(TWO_FACTOR_KEY), false);
  assert.equal(SYNC_KEYS.some(key => key.startsWith('security:')), false);
});
