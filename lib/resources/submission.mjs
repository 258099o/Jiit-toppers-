import { createHash } from 'node:crypto';

/**
 * Accept only HTTPS links hosted on the two Google resource domains.
 * Exact hostname matching intentionally rejects lookalike and suffix domains.
 */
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

export function isValidIdempotencyKey(value) {
  return typeof value === 'string' && /^[A-Za-z0-9._:-]{8,80}$/.test(value);
}

/** Hash the validated, normalized submission payload for safe retry comparison. */
export function hashResourceSubmission(payload) {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}
