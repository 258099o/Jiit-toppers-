/**
 * Spaced revision planner. Spreads topics across the days before an exam,
 * then schedules short reviews of each topic 1, 3 and 7 days after it is
 * first studied (when those days fall before the exam). Pure and testable.
 */

const DAY = 86_400_000;

function toDay(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

const iso = (time) => new Date(time).toISOString().slice(0, 10);

/**
 * @param {{ topics: string[], startDate: string, examDate: string, reviewOffsets?: number[] }} input
 * @returns {{ ok: true, days: { date: string, items: { topic: string, kind: 'learn' | 'review' | 'mock' }[] }[] } | { ok: false, reason: string }}
 */
export function buildRevisionPlan({ topics, startDate, examDate, reviewOffsets = [1, 3, 7] }) {
  const cleaned = (Array.isArray(topics) ? topics : [])
    .map((topic) => (typeof topic === 'string' ? topic.trim() : ''))
    .filter(Boolean)
    .slice(0, 60);
  if (!cleaned.length) return { ok: false, reason: 'NO_TOPICS' };

  const start = toDay(startDate);
  const exam = toDay(examDate);
  if (start === null || exam === null) return { ok: false, reason: 'INVALID_DATE' };
  // The day before the exam is reserved for a full mock / light review.
  const studyDays = Math.round((exam - start) / DAY) - 1;
  if (studyDays < 1) return { ok: false, reason: 'TOO_CLOSE' };

  const days = new Map();
  const add = (time, item) => {
    const key = iso(time);
    if (!days.has(key)) days.set(key, []);
    days.get(key).push(item);
  };

  const perDay = Math.ceil(cleaned.length / studyDays);
  cleaned.forEach((topic, index) => {
    const offset = Math.floor(index / perDay);
    const learnDay = start + offset * DAY;
    add(learnDay, { topic, kind: 'learn' });
    for (const gap of reviewOffsets) {
      const reviewDay = learnDay + gap * DAY;
      if (reviewDay < exam - DAY) add(reviewDay, { topic, kind: 'review' });
    }
  });
  add(exam - DAY, { topic: 'Full mock paper and formula sheet review', kind: 'mock' });

  return {
    ok: true,
    days: [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, items]) => ({ date, items })),
  };
}
