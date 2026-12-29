import { readTextBounded } from './read-text-bounded.mjs';

/** Reads and parses a JSON request body without buffering more than maxBytes. */
export async function readJsonBounded(request, maxBytes) {
  const text = await readTextBounded(request, maxBytes);
  if (!text.ok) return { ok: false, reason: text.reason === 'TOO_LARGE' ? 'TOO_LARGE' : 'INVALID_JSON' };
  try {
    return { ok: true, value: JSON.parse(text.value) };
  } catch {
    return { ok: false, reason: 'INVALID_JSON' };
  }
}
