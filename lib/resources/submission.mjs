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


export function hashResourceSubmission(payload) {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export function isValidIdempotencyKey(value, maxLength = 80) {
  const max = Number.isSafeInteger(maxLength) ? Math.min(128, Math.max(8, maxLength)) : 80;
  return typeof value === 'string'
    && value.length >= 8
    && value.length <= max
    && /^[A-Za-z0-9._:-]+$/.test(value);
}
