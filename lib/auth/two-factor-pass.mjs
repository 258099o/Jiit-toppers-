import { createHmac, timingSafeEqual } from 'node:crypto';

/** Stored as synced items, but never handed to a browser. */
export const TWO_FACTOR_KEY = 'security:2fa';
export const TWO_FACTOR_PENDING_KEY = 'security:2fa:pending';
export const PRIVATE_KEY_PREFIX = 'security:';
export const TWO_FACTOR_COOKIE = 'jt_2fa_ok';
export const TWO_FACTOR_PASS_S = 12 * 60 * 60;

const mac = (secret, text) => createHmac('sha256', secret).update(`2fa-pass:${text}`).digest('base64url');

/** Proof that this browser entered the second code. Setting two-factor up again makes older passes useless. */
export function signPass({ secret, userId, enrolledAt, now = Date.now() }) {
  const issued = Math.floor(now / 1000);
  return `${issued}.${mac(secret, `${userId}.${enrolledAt}.${issued}`)}`;
}

export function passIsValid(pass, { secret, userId, enrolledAt, now = Date.now() }) {
  const match = typeof pass === 'string' ? /^(\d{1,12})\.([\w-]{43})$/.exec(pass) : null;
  if (!match || !secret) return false;
  const age = Math.floor(now / 1000) - Number(match[1]);
  if (age < 0 || age > TWO_FACTOR_PASS_S) return false;
  return timingSafeEqual(Buffer.from(match[2]), Buffer.from(mac(secret, `${userId}.${enrolledAt}.${match[1]}`)));
}

/** The saved setup, 'off' without one, or 'broken' when it cannot be read (never treated as off). */
export function readSetup(value) {
  if (value === null || value === undefined) return 'off';
  try {
    const setup = JSON.parse(value);
    if (setup?.enabled === false) return 'off';
    return setup?.enabled === true && typeof setup.secret === 'string' && setup.secret && typeof setup.enrolledAt === 'string' ? setup : 'broken';
  } catch {
    return 'broken';
  }
}
