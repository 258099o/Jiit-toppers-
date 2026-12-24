/**
 * Sleep planning around classes. Sleep runs in cycles of about 90 minutes;
 * waking at the end of a cycle rather than in the middle of one usually feels
 * easier. Pure functions over minutes since midnight.
 */
export const CYCLE_MINUTES = 90;
export const FALL_ASLEEP_MINUTES = 15;

const DAY = 24 * 60;
const wrap = (m) => ((m % DAY) + DAY) % DAY;
const pad = (n) => String(n).padStart(2, '0');

/** "HH:MM" for minutes since midnight (wraps past midnight). */
export const clock = (minutes) => `${pad(Math.floor(wrap(minutes) / 60))}:${pad(wrap(minutes) % 60)}`;

/** Earliest class start on an ISO day (1 = Monday), in minutes, or null. */
export function firstClassStart(slots, day) {
  let first = null;
  for (const slot of slots ?? []) {
    if (slot.day !== day) continue;
    const match = /^(\d{1,2}):(\d{2})$/.exec(slot.start ?? '');
    if (!match) continue;
    const m = Number(match[1]) * 60 + Number(match[2]);
    if (first === null || m < first) first = m;
  }
  return first;
}

/**
 * Bedtimes that end a whole number of cycles at the wake-up time, longest
 * sleep first. `readyMinutes` is time to wash, eat and reach class.
 */
export function bedtimesFor(classStart, { readyMinutes = 45, cycles = [6, 5, 4] } = {}) {
  const wake = classStart - readyMinutes;
  return {
    wake: clock(wake),
    options: cycles.map((n) => ({ cycles: n, hours: (n * CYCLE_MINUTES) / 60, bedtime: clock(wake - n * CYCLE_MINUTES - FALL_ASLEEP_MINUTES) })),
  };
}

/** Wake-up times if you go to bed at `nowMinutes`, shortest sleep first. */
export function wakeTimesFrom(nowMinutes, cycles = [4, 5, 6]) {
  return cycles.map((n) => ({ cycles: n, hours: (n * CYCLE_MINUTES) / 60, wake: clock(nowMinutes + FALL_ASLEEP_MINUTES + n * CYCLE_MINUTES) }));
}
