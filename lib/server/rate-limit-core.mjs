/**
 * The pure parts of rate limiting. A whole hostel can share one address, so a
 * signed-in route counts each account against its own limit and holds the
 * address to a much higher ceiling.
 */

const STUDENTS_PER_ADDRESS = 20;
const MOST_PER_ADDRESS_A_MINUTE = 1_200;

/** The ceiling for everyone behind one address, given the limit for one account. Never below that limit. */
export function addressCeiling(max, windowMs) {
  const most = Math.floor(MOST_PER_ADDRESS_A_MINUTE * (Math.max(windowMs, 60_000) / 60_000));
  return Math.max(max, Math.min(max * STUDENTS_PER_ADDRESS, most));
}

/** Whole seconds until a window ends, at least one. */
export function retryAfterSeconds(resetMs) {
  return Number.isFinite(resetMs) ? Math.max(1, Math.ceil(resetMs / 1000)) : 60;
}

/** "Please try again in a minute.", or a longer wait when it really is longer. */
export function retryMessage(seconds) {
  if (seconds <= 60) return 'Too many requests. Please try again in a minute.';
  const minutes = Math.ceil(seconds / 60);
  return `Too many requests. Please try again in ${minutes >= 55 ? 'an hour' : `${minutes} minutes`}.`;
}

/**
 * Counts one hit. Returns 0 while within the limit, otherwise the seconds to
 * wait. When the counter cannot be reached the request is refused, so an outage
 * never removes a limit.
 */
export async function secondsToWait(hit, key, max, windowMs) {
  try {
    const { count, resetMs } = await hit(key, windowMs);
    return count <= max ? 0 : retryAfterSeconds(resetMs);
  } catch {
    return 60;
  }
}
