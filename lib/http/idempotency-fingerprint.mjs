import { createHash } from 'node:crypto';

/** Stable SHA-256 fingerprint of the exact request bytes used for idempotency checks. */
export function fingerprintRequestBody(body) {
  if (typeof body !== 'string' && !Buffer.isBuffer(body) && !(body instanceof Uint8Array)) {
    throw new TypeError('Request body must be bytes or a string');
  }
  return createHash('sha256').update(body).digest('hex');
}
