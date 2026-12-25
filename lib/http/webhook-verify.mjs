import crypto from 'node:crypto';
import { constantTimeEqual } from '../auth/crypto-hardening.mjs';

/** Signs a raw request body using `t=<unixSec>,v1=<hexHmacSha256>`. */
export function signWebhookPayload(rawBody, secret, timestampSec = Math.floor(Date.now() / 1000)) {
  const signedPayload = `${timestampSec}.${rawBody}`;
  const sig = crypto.createHmac('sha256', secret).update(signedPayload, 'utf8').digest('hex');
  return `t=${timestampSec},v1=${sig}`;
}

/**
 * Verifies an HMAC-SHA256 webhook signature header (`t=<unixSec>,v1=<hex>`)
 * over the raw payload body with replay-window enforcement.
 */
export function verifyWebhookSignature({
  rawBody,
  signatureHeader,
  secret,
  toleranceSeconds = 300,
  nowSec = Math.floor(Date.now() / 1000),
}) {
  if (typeof rawBody !== 'string' || typeof signatureHeader !== 'string' || typeof secret !== 'string' || !secret) {
    return { ok: false, reason: 'MISSING_SIGNATURE_INPUT' };
  }

  let timestamp = null;
  const signatures = [];
  for (const part of signatureHeader.split(',')) {
    const [k, v] = part.split('=').map(item => item.trim());
    if (k === 't' && /^\d+$/.test(v ?? '')) timestamp = Number(v);
    if (k === 'v1' && /^[a-f0-9]{64}$/i.test(v ?? '')) signatures.push(v.toLowerCase());
  }

  if (timestamp === null || signatures.length === 0) {
    return { ok: false, reason: 'MALFORMED_SIGNATURE_HEADER' };
  }

  if (Math.abs(nowSec - timestamp) > toleranceSeconds) {
    return { ok: false, reason: 'SIGNATURE_EXPIRED' };
  }

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`, 'utf8')
    .digest('hex')
    .toLowerCase();

  const valid = signatures.some(sig => constantTimeEqual(sig, expected));
  return valid ? { ok: true, timestamp } : { ok: false, reason: 'SIGNATURE_MISMATCH' };
}
