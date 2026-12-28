/** Validate both INCR and PEXPIRE results from an Upstash fixed-window pipeline. */
export function fixedWindowCount(results) {
  if (!Array.isArray(results) || results.length < 2) return null;
  const count = results[0]?.result;
  const expiry = results[1]?.result;
  if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 1) return null;
  // PEXPIRE returns 1 when it sets the TTL and 0 when an existing TTL is kept.
  if (expiry !== 0 && expiry !== 1) return null;
  return count;
}
