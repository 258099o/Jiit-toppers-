import { createHash, randomBytes } from 'node:crypto';

/** The pure parts of "Continue with Google": what we send, and what we accept back. */

export const SIGN_IN_STATE_PREFIX = 'signin.';
export const SIGN_IN_MAX_AGE_S = 600;

const ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

/** One-time values for a single attempt. They stay in a sealed cookie until Google sends the student back. */
export function newAttempt(next) {
  return {
    state: SIGN_IN_STATE_PREFIX + randomBytes(24).toString('base64url'),
    nonce: randomBytes(24).toString('base64url'),
    verifier: randomBytes(48).toString('base64url'),
    next,
    at: Date.now(),
  };
}

export function isSignInState(state) {
  return typeof state === 'string' && state.startsWith(SIGN_IN_STATE_PREFIX);
}

export function googleAuthUrl({ clientId, redirectUri, attempt }) {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account',
    state: attempt.state,
    nonce: attempt.nonce,
    code_challenge: createHash('sha256').update(attempt.verifier).digest('base64url'),
    code_challenge_method: 'S256',
  }).toString();
  return url;
}

/** The Google client named in an address of Google's account chooser, or null for any other address. */
export function clientIdInGoogleUrl(location) {
  try {
    const url = new URL(location);
    return url.protocol === 'https:' && url.hostname === 'accounts.google.com' ? url.searchParams.get('client_id') : null;
  } catch {
    return null;
  }
}

export function isFreshAttempt(attempt, now = Date.now()) {
  return Boolean(attempt)
    && isSignInState(attempt.state)
    && typeof attempt.nonce === 'string'
    && typeof attempt.verifier === 'string'
    && Number.isFinite(attempt.at)
    && now - attempt.at >= 0
    && now - attempt.at <= SIGN_IN_MAX_AGE_S * 1000;
}

/**
 * Checks that an ID token was made for this site, this attempt and a verified
 * address. The signature is checked by the sign-in service that receives it.
 */
export function idTokenProblem(token, { clientId, nonce, now = Date.now() }) {
  let claims;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return 'malformed';
    claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    return 'malformed';
  }
  if (!claims || typeof claims !== 'object') return 'malformed';
  if (!ISSUERS.has(claims.iss)) return 'issuer';
  if (claims.aud !== clientId) return 'audience';
  if (claims.nonce !== nonce) return 'nonce';
  if (typeof claims.exp !== 'number' || claims.exp * 1000 <= now) return 'expired';
  if (typeof claims.email !== 'string' || claims.email_verified !== true) return 'unverified';
  return null;
}

/** Password sign-in is not offered here, so its addresses are closed on our relay. */
const PASSWORD_PATHS = new Set([
  'sign-up/email', 'sign-in/email', 'request-password-reset', 'forget-password', 'reset-password', 'set-password',
  'change-password', 'forget-password/email-otp', 'email-otp/request-password-reset', 'email-otp/reset-password',
]);

export function isPasswordPath(segments) {
  const path = segments.join('/').toLowerCase().replace(/\/+$/, '');
  return PASSWORD_PATHS.has(path) || path.startsWith('reset-password/');
}
