/** Reads a UTF-8 request body without buffering more than maxBytes. */
export async function readTextBounded(request, maxBytes) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || !request?.body) {
    return { ok: false, reason: 'INVALID_BODY' };
  }

  const declaredLength = request.headers?.get?.('content-length');
  if (declaredLength && /^\d+$/.test(declaredLength) && Number(declaredLength) > maxBytes) {
    try { await request.body.cancel(); } catch { /* The stream may already be consumed. */ }
    return { ok: false, reason: 'TOO_LARGE' };
  }

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        try { await reader.cancel(); } catch { /* The stream may already be closed. */ }
        return { ok: false, reason: 'TOO_LARGE' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, reason: 'INVALID_BODY' };
  } finally {
    try { reader.releaseLock(); } catch { /* A cancelled stream may already be unlocked. */ }
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return { ok: true, value: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
  } catch {
    return { ok: false, reason: 'INVALID_BODY' };
  }
}
