import { createHash } from 'node:crypto';

/**
 * Limits for the /api/auth/* relay. Anything that can check a code, and any path
 * not named here, shares one strict limit per address. Checks and sent codes are
 * also counted per email, so changing networks buys no more guesses.
 */

const MINUTE = 60_000;
const STRICT = { scope: 'auth:strict', max: 40, windowMs: MINUTE };
const EMAIL_CHECKS = { scope: 'auth:code-check', max: 10, windowMs: 15 * MINUTE };
const EMAIL_SENDS = { scope: 'auth:code-send', max: 8, windowMs: 15 * MINUTE };

const RULES = new Map([
  // Nothing to guess: leaving, reading the session, or starting Google sign-in.
  ['sign-out', { address: { scope: 'auth:open', max: 300, windowMs: MINUTE } }],
  ['get-session', { address: { scope: 'auth:open', max: 300, windowMs: MINUTE } }],
  ['sign-in/social', { address: { scope: 'auth:open', max: 300, windowMs: MINUTE } }],
  ['email-otp/send-verification-otp', { address: { scope: 'auth:send', max: 80, windowMs: MINUTE }, email: EMAIL_SENDS }],
  ['sign-in/email-otp', { address: STRICT, email: EMAIL_CHECKS }],
  ['email-otp/verify-email', { address: STRICT, email: EMAIL_CHECKS }],
  ['email-otp/check-verification-otp', { address: STRICT, email: EMAIL_CHECKS }],
]);

/**
 * The limits for a path, or null when the path must be refused. Dots, slashes
 * and escapes inside a segment could reach a different route upstream than the
 * one limited here.
 */
export function relayLimits(path) {
  if (!Array.isArray(path) || !path.length || !path.every(part => /^[A-Za-z0-9_-]+$/.test(part))) return null;
  return RULES.get(path.join('/').toLowerCase()) ?? { address: STRICT };
}

/** A key for an email that does not store the address itself. Null when there is no email to count. */
export function emailKey(contentType, body) {
  // Only JSON: a form body could name one email here and another upstream.
  if (!/^application\/json\s*(;|$)/i.test(contentType ?? '')) return null;
  const email = body && typeof body === 'object' && !Array.isArray(body) ? body.email : null;
  if (typeof email !== 'string' || !email.trim() || email.length > 320) return null;
  return createHash('sha256').update(email.trim().toLowerCase()).digest('hex').slice(0, 32);
}
