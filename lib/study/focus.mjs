/**
 * Focus sessions: what was studied, for how long, on which day.
 * See tests/study.test.mjs.
 */
export const STUDY_LOG_KEY = 'jiit-toppers:study-log:v1';
export const MAX_SESSIONS = 500;

export function logSession(log, session) {
  const minutes = Math.round(session.minutes);
  if (!(minutes >= 1) || minutes > 600) return log ?? [];
  const entry = { subject: String(session.subject || 'General').trim().slice(0, 60) || 'General', minutes, date: session.date };
  return [...(log ?? []), entry].slice(-MAX_SESSIONS);
}

/** Minutes per subject over the `days` days ending today (inclusive), most first. */
export function minutesBySubject(log, today, days = 7) {
  const from = new Date(`${today}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - (days - 1));
  const start = from.toISOString().slice(0, 10);
  const totals = new Map();
  for (const s of log ?? []) if (s.date >= start && s.date <= today) totals.set(s.subject, (totals.get(s.subject) ?? 0) + s.minutes);
  return [...totals.entries()].map(([subject, minutes]) => ({ subject, minutes })).sort((a, b) => b.minutes - a.minutes);
}

/** Consecutive days with any study, counting back from today (or yesterday if nothing yet today). */
export function streak(log, today) {
  const days = new Set((log ?? []).map(s => s.date));
  const d = new Date(`${today}T00:00:00Z`);
  if (!days.has(today)) d.setUTCDate(d.getUTCDate() - 1);
  let count = 0;
  while (days.has(d.toISOString().slice(0, 10))) { count += 1; d.setUTCDate(d.getUTCDate() - 1); }
  return count;
}

export const formatMinutes = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);
