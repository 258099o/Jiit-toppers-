/**
 * A day-by-day record of portal attendance kept on the student's device (and
 * synced to their account), so the site can draw trends and warn early even
 * after the portal session has ended. Pure functions; see
 * tests/attendance-history.test.mjs.
 *
 * Shape: { semester, target, days: { 'YYYY-MM-DD': { [subjectKey]: [held, attended, name] } } }
 */
export const ATTENDANCE_HISTORY_KEY = 'jiit-toppers:attendance-history:v1';
const MAX_DAYS = 200;

export const subjectKey = (subject) => (subject.code || subject.name || '').trim().slice(0, 40);

/** Adds today's counts. A new semester starts a fresh record. */
export function recordAttendance(history, semester, subjects, date, target = 75) {
  const base = history && history.semester === semester ? history : { semester, target, days: {} };
  const day = {};
  for (const subject of subjects ?? []) {
    if (!Number.isFinite(subject.held) || !Number.isFinite(subject.attended) || subject.held <= 0) continue;
    const key = subjectKey(subject);
    if (key) day[key] = [subject.held, subject.attended, String(subject.name ?? key).slice(0, 80)];
  }
  if (!Object.keys(day).length) return base;
  const days = { ...base.days, [date]: day };
  const keys = Object.keys(days).sort();
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX_DAYS))) delete days[old];
  return { semester, target: base.target ?? target, days };
}

/** Percentage per recorded day for one subject, oldest first. */
export function subjectSeries(history, key) {
  if (!history?.days) return [];
  return Object.keys(history.days).sort().flatMap(date => {
    const row = history.days[date][key];
    return row ? [{ date, pct: (row[1] / row[0]) * 100, held: row[0], attended: row[1] }] : [];
  });
}

/** Latest counts for every subject, from the most recent day each appears. */
export function latestSubjects(history) {
  const out = new Map();
  for (const date of Object.keys(history?.days ?? {}).sort()) {
    for (const [key, [held, attended, name]] of Object.entries(history.days[date])) out.set(key, { key, name, held, attended, date });
  }
  return [...out.values()];
}

/**
 * Sorts subjects into below target, one absence away from dropping below it
 * ("at risk"), and safe, with how many classes can be missed or must be attended.
 */
export function attendanceRisk(subjects, target = 75) {
  const below = [];
  const atRisk = [];
  const safe = [];
  for (const s of subjects ?? []) {
    if (!(s.held > 0) || !(s.attended >= 0)) continue;
    const pct = (s.attended / s.held) * 100;
    const t = target / 100;
    const canMiss = Math.max(0, Math.floor((s.attended - t * s.held) / t + 1e-9));
    const mustAttend = t >= 1 ? null : Math.max(0, Math.ceil((t * s.held - s.attended) / (1 - t) - 1e-9));
    const row = { ...s, pct, canMiss, mustAttend };
    if (pct < target) below.push(row);
    else if (canMiss === 0) atRisk.push(row);
    else safe.push(row);
  }
  const byPct = (a, b) => a.pct - b.pct;
  return { below: below.sort(byPct), atRisk: atRisk.sort(byPct), safe: safe.sort(byPct) };
}

/** Change in percentage points over the last `days` recorded days (null if too little data). */
export function recentChange(series, days = 7) {
  if (series.length < 2) return null;
  const last = series[series.length - 1];
  const since = Date.parse(last.date) - days * 864e5;
  const first = series.find(point => Date.parse(point.date) >= since) ?? series[0];
  if (first === last) return null;
  return Math.round((last.pct - first.pct) * 10) / 10;
}
