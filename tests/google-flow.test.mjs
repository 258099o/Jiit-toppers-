import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { clientIdInGoogleUrl, googleAuthUrl, idTokenProblem, isFreshAttempt, isPasswordPath, isSignInState, newAttempt } from '../lib/auth/google-flow.mjs';

const clientId = 'client.apps.googleusercontent.com';
const now = Date.UTC(2026, 11, 28);
const good = { iss: 'https://accounts.google.com', aud: clientId, nonce: 'n1', exp: now / 1000 + 600, email: 'a@mail.jiit.ac.in', email_verified: true };
const token = claims => `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;
const check = changes => idTokenProblem(token({ ...good, ...changes }), { clientId, nonce: 'n1', now });

test('only Google\'s own address can name the client Neon uses', () => {
  assert.equal(clientIdInGoogleUrl(`https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}`), clientId);
  for (const other of [`https://accounts.google.com.evil.example/?client_id=${clientId}`, `http://accounts.google.com/?client_id=${clientId}`, 'https://accounts.google.com/', '/sign-in', '', null, undefined]) {
    assert.equal(clientIdInGoogleUrl(other), null);
  }
});

test('the Google address asks only for identity and carries the one-time values', () => {
  const attempt = newAttempt('/vault');
  const params = googleAuthUrl({ clientId, redirectUri: 'https://site.test/api/classroom/callback', attempt }).searchParams;
  assert.equal(params.get('scope'), 'openid email profile');
  assert.equal(params.get('state'), attempt.state);
  assert.equal(params.get('nonce'), attempt.nonce);
  assert.equal(params.get('code_challenge'), createHash('sha256').update(attempt.verifier).digest('base64url'));
  assert.ok(![...params.values()].includes(attempt.verifier));
});

test('sign-in, Classroom and Drive returns are told apart', () => {
  assert.equal(isSignInState(newAttempt('/').state), true);
  for (const other of ['drive.abc', 'abc', '', null, undefined]) assert.equal(isSignInState(other), false);
});

test('an attempt expires and cannot come from the future', () => {
  const attempt = { ...newAttempt('/'), at: now };
  assert.equal(isFreshAttempt(attempt, now + 599_000), true);
  assert.equal(isFreshAttempt(attempt, now + 601_000), false);
  assert.equal(isFreshAttempt(attempt, now - 1), false);
  assert.equal(isFreshAttempt(null, now), false);
});

test('only a verified token for this site and this attempt is accepted', () => {
  assert.equal(check({}), null);
  assert.equal(check({ iss: 'https://evil.test' }), 'issuer');
  assert.equal(check({ aud: 'someone-else' }), 'audience');
  assert.equal(check({ nonce: 'other' }), 'nonce');
  assert.equal(check({ nonce: undefined }), 'nonce');
  assert.equal(check({ exp: now / 1000 }), 'expired');
  assert.equal(check({ email_verified: false }), 'unverified');
  assert.equal(check({ email_verified: 'true' }), 'unverified');
  assert.equal(idTokenProblem('nonsense', { clientId, nonce: 'n1', now }), 'malformed');
  assert.equal(idTokenProblem('a.b.c', { clientId, nonce: 'n1', now }), 'malformed');
});

test('password addresses are closed while code and Google sign-in stay open', () => {
  for (const path of ['sign-up/email', 'sign-in/email', 'Sign-In/Email', 'reset-password', 'reset-password/abc', 'email-otp/reset-password']) assert.equal(isPasswordPath(path.split('/')), true, path);
  for (const path of ['sign-in/email-otp', 'email-otp/send-verification-otp', 'sign-in/social', 'get-session', 'sign-out']) assert.equal(isPasswordPath(path.split('/')), false, path);
});
