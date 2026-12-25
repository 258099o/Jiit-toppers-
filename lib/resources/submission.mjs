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
