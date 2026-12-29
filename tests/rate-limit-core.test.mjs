import test from 'node:test';
import assert from 'node:assert/strict';
import { emailKey, relayLimits } from '../lib/auth/relay-limits.mjs';
import { failureText, rateLimitText } from '../lib/client/api-errors.mjs';
import { addressCeiling, retryAfterSeconds, retryMessage, secondsToWait } from '../lib/server/rate-limit-core.mjs';

const MINUTE = 60_000;

/** Counts like the in-memory window in lib/server/cache.ts, with a clock the test controls. */
function windows() {
  const counts = new Map();
  const clock = { now: 0 };
  const hit = async (key, windowMs) => {
    const current = counts.get(key);
    const entry = current && current.ends > clock.now ? current : { count: 0, ends: clock.now + windowMs };
    entry.count += 1;
    counts.set(key, entry);
    return { count: entry.count, resetMs: entry.ends - clock.now };
  };
  return { hit, clock };
}

test('one busy student does not use up the limit of others on the same address', async () => {
  const { hit } = windows();
  const request = async user => (await secondsToWait(hit, 'address', addressCeiling(10, MINUTE), MINUTE)) || secondsToWait(hit, user, 10, MINUTE);
  for (let i = 0; i < 10; i += 1) assert.equal(await request('a'), 0);
  assert.equal(await request('a'), 60);
  for (let i = 0; i < 10; i += 1) assert.equal(await request('b'), 0);
});

test('an address still has a ceiling', async () => {
  const { hit } = windows();
  const ceiling = addressCeiling(10, MINUTE);
  for (let i = 0; i < ceiling; i += 1) assert.equal(await secondsToWait(hit, 'address', ceiling, MINUTE), 0);
  assert.ok(await secondsToWait(hit, 'address', ceiling, MINUTE) > 0);
});

test('address ceilings are generous, bounded, and never below the account limit', () => {
  assert.equal(addressCeiling(10, MINUTE), 200);
  assert.equal(addressCeiling(180, MINUTE), 1_200);
  assert.equal(addressCeiling(3, 60 * MINUTE), 60);
  assert.equal(addressCeiling(5_000, MINUTE), 5_000);
});

test('the wait is the time left in the window, and ends with it', async () => {
  const { hit, clock } = windows();
  await secondsToWait(hit, 'k', 1, MINUTE);
  clock.now = 45_500;
  assert.equal(await secondsToWait(hit, 'k', 1, MINUTE), 15);
  clock.now = MINUTE;
  assert.equal(await secondsToWait(hit, 'k', 1, MINUTE), 0);
});

test('an unreachable counter refuses the request', async () => {
  assert.equal(await secondsToWait(async () => { throw new Error('down'); }, 'k', 100, MINUTE), 60);
});

test('messages say how long to wait', () => {
  assert.equal(retryAfterSeconds(1), 1);
  assert.equal(retryAfterSeconds(Number.NaN), 60);
  assert.match(retryMessage(5), /try again in a minute\./);
  assert.match(retryMessage(61), /in 2 minutes\./);
  assert.match(retryMessage(15 * 60), /in 15 minutes\./);
  assert.match(retryMessage(3_600), /in an hour\./);
});

test('code checks are strict per address and counted per email', () => {
  for (const path of ['sign-in/email-otp', 'Sign-In/Email-OTP', 'email-otp/verify-email', 'email-otp/check-verification-otp']) {
    const { address, email } = relayLimits(path.split('/'));
    assert.equal(address.max, 40, path);
    assert.equal(email.max, 10, path);
    assert.equal(email.windowMs, 15 * MINUTE, path);
  }
});

test('an unknown auth path gets the same strict address limit as code checks', () => {
  const strict = relayLimits(['sign-in', 'email-otp']).address;
  for (const path of [['two-factor', 'verify-totp'], ['phone-number', 'verify'], ['something-new']]) assert.deepEqual(relayLimits(path), { address: strict });
  assert.ok(relayLimits(['sign-out']).address.max > strict.max);
  assert.notEqual(relayLimits(['sign-out']).address.scope, strict.scope);
});

test('paths that could reach another route upstream are refused', () => {
  for (const path of [['x', '..', 'sign-in', 'email-otp'], ['.', 'sign-in'], ['%2e%2e', 'sign-in'], ['sign-in/email-otp'], ['sign-in', 'email-otp?x'], ['sign-in', 'email-otp#'], ['a\\b'], ['sign-in', '', 'email-otp'], [], undefined]) {
    assert.equal(relayLimits(path), null, JSON.stringify(path));
  }
});

test('an email is counted once however it is typed, and never stored', () => {
  const json = 'application/json; charset=utf-8';
  const key = emailKey(json, { email: 'Student@Example.com ' });
  assert.equal(key, emailKey('application/json', { email: 'student@example.com' }));
  assert.doesNotMatch(key, /student|@/i);
  assert.notEqual(key, emailKey(json, { email: 'other@example.com' }));
});

test('a body whose email cannot be counted is refused', () => {
  assert.equal(emailKey('application/x-www-form-urlencoded', { email: 'a@b.c' }), null);
  assert.equal(emailKey('application/jsonp', { email: 'a@b.c' }), null);
  assert.equal(emailKey(null, { email: 'a@b.c' }), null);
  for (const body of [null, [], {}, { email: '' }, { email: ['a@b.c'] }, { email: 'a'.repeat(400) }]) assert.equal(emailKey('application/json', body), null);
});

test('the page shows the limit message only when a limit was hit', async () => {
  assert.equal(rateLimitText({ error: 'RATE_LIMITED', message: 'Wait.' }), 'Wait.');
  assert.match(rateLimitText({ error: 'RATE_LIMITED' }), /in a minute/);
  assert.equal(rateLimitText({ error: 'NOT_FOUND', message: 'Gone.' }), null);
  assert.equal(await failureText(Response.json({ error: 'RATE_LIMITED', message: 'Wait.' }, { status: 429 }), 'Failed.'), 'Wait.');
  assert.equal(await failureText(Response.json({ error: 'TERM_LIMIT' }, { status: 429 }), 'Failed.'), 'Failed.');
  assert.equal(await failureText(null, 'Failed.'), 'Failed.');
});
