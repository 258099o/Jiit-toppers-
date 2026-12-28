import { createHash } from 'node:crypto';

/** Stable SHA-256 fingerprint of the exact request bytes used for idempotency checks. */
export function fingerprintRequestBody(body) {
  if (typeof body === 'string') return createHash('sha256').update(body).digest('hex');
  if (body instanceof ArrayBuffer) return createHash('sha256').update(Buffer.from(body)).digest('hex');
  if (Buffer.isBuffer(body) || body instanceof Uint8Array) return createHash('sha256').update(body).digest('hex');
  throw new TypeError('Request body must be bytes or a string');
}
