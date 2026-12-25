import { createHash } from 'node:crypto';

/** Hashes normalized search input so raw queries never become Redis key material. */
export function searchCacheKey(query, signedIn) {
  const normalized = typeof query === 'string' ? query.trim().toLowerCase() : '';
  const digest = createHash('sha256').update(normalized).digest('hex');
  return `search:v1:${signedIn ? 'signed-in' : 'public'}:${digest}`;
}
