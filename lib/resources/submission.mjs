import { createHash } from 'node:crypto';

export function isGoogleDriveUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:'
      && ['drive.google.com', 'docs.google.com'].includes(url.hostname.toLowerCase())
      && !url.username
      && !url.password
      && (!url.port || url.port === '443');
  } catch {
    return false;
  }
}

/** Idempotency-Key syntax shared by API routes and tests. */
export function isValidIdempotencyKey(value, maxLength = 128) {
  const max = Number.isSafeInteger(maxLength) ? Math.min(128, Math.max(8, maxLength)) : 128;
  return typeof value === 'string'
    && value.length >= 8
    && value.length <= max
    && /^[A-Za-z0-9._:-]+$/.test(value);
}

/** Hash a validated, normalized payload for deterministic retry comparisons. */
export function hashResourceSubmission(payload) {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

/** Prisma unique-constraint conflict predicate, safe for unknown thrown values. */
export function isPrismaUniqueConstraintError(error) {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === 'P2002');
}
