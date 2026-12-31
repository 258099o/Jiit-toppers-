import { request } from './request';

type Session = { id: string; url: string; mime: string };

export async function transferToDrive(file: File, { id, url, mime }: Session) {
  const key = encodeURIComponent(id);
  // A lost PUT response does not tell us whether Drive stored the bytes.
  // Always ask the authenticated server to check the file before cleanup.
  const sent = await fetch(url, {
    method: 'PUT', headers: { 'Content-Type': mime }, body: file,
    credentials: 'omit', signal: AbortSignal.timeout(300_000),
  }).then(response => response.ok, () => false);
  const checked = await request<{ verified: boolean }>(
    '/api/resources/upload/' + key, { method: 'POST', timeoutMs: 60_000 },
  );
  if (checked.ok && checked.data?.verified === true) return null;
  if (!checked.ok && checked.status === 409 && checked.error === 'UPLOAD_NOT_VERIFIED') {
    const removed = await request('/api/resources/' + key, { method: 'DELETE' });
    if (removed.ok) return sent
      ? 'Drive could not verify this file. Check its contents and file type.'
      : 'The Drive transfer failed. Retry or submit a Google Drive link.';
  }
  return 'Upload status is uncertain. Check your pending submissions before retrying.';
}
