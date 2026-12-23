/**
 * The leave planner: "I'm away from the 20th to the 27th" - every class the
 * student's timetable has on those dates (skipping Sundays, JIIT holidays and
 * breaks), what that does to each subject's attendance, and how many classes
 * in a row they need after coming back to reach the target again.
 * Each timetable slot counts as one class, an estimate. See tests/leave-plan.test.mjs.
 */
import { matchSubject } from './skip-day.mjs';

export const MAX_LEAVE_DAYS = 60;
const DAY_MS = 86_400_000;

const parse = ymd => (/^\d{4}-\d{2}-\d{2}$/.test(String(ymd)) ? Date.parse(`${ymd}T00:00:00Z`) : NaN);
const ymdOf = ms => new Date(ms).toISOString().slice(0, 10);

/** Dates JIIT is closed: every day of each holiday and break, as a Set of YYYY-MM-DD. */
export function closedDates(entries) {
  const out = new Set();
  for (const entry of entries ?? []) {
    const from = parse(entry?.start);
    const to = parse(entry?.end ?? entry?.start);
    if (!Number.isFinite(from) || !Number.isFinite(to) || to < from || to - from > 120 * DAY_MS) continue;
    for (let ms = from; ms <= to; ms += DAY_MS) out.add(ymdOf(ms));
  }
  return out;
}

/** Classes in a row needed to bring attended/held back to the target (0 when already there). */
export function classesToRecover(attended, held, target) {
  const t = target / 100;
  if (held <= 0 || attended / held >= t) return 0;
  if (t >= 1) return null;
  return Math.ceil((t * held - attended) / (1 - t) - 1e-9);
}

export function leavePlan(timetable, rows, fromYmd, toYmd, { target = 75, closed = new Set() } = {}) {
  const from = parse(fromYmd);
  const to = parse(toYmd);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return { ok: false, reason: 'INVALID_DATE' };
  if (to < from) return { ok: false, reason: 'END_BEFORE_START' };
  if ((to - from) / DAY_MS + 1 > MAX_LEAVE_DAYS) return { ok: false, reason: 'TOO_LONG' };

  const missed = [];
  const skipped = [];
  let teachingDays = 0;
  for (let ms = from; ms <= to; ms += DAY_MS) {
    const ymd = ymdOf(ms);
    const weekday = new Date(ms).getUTCDay() || 7;
    if (weekday === 7) continue;
    if (closed.has(ymd)) { skipped.push(ymd); continue; }
    const today = (timetable ?? []).filter(slot => slot.day === weekday);
    if (today.length) teachingDays += 1;
    missed.push(...today);
  }
  const norm = v => String(v ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const bySubject = new Map();
  for (const slot of missed) {
    const id = norm(slot.code) || norm(slot.subject);
    if (!id) continue;
    const entry = bySubject.get(id) ?? { subject: slot.subject || slot.code, code: slot.code, classes: 0, slot };
    entry.classes += 1;
    bySubject.set(id, entry);
  }
  const subjects = [...bySubject.values()].map(({ slot, ...entry }) => {
    const row = matchSubject(slot, rows ?? []);
    if (!row || !(row.held > 0)) return { ...entry, matched: false, recover: null };
    const held = row.held + entry.classes;
    const after = (row.attended / held) * 100;
    return { ...entry, matched: true, now: (row.attended / row.held) * 100, after, safe: after >= target, recover: classesToRecover(row.attended, held, target) };
  });
  const matched = subjects.filter(x => x.matched);
  const verdict = !subjects.length ? 'no-classes' : matched.some(x => !x.safe) ? 'risky' : matched.length < subjects.length ? 'partly-known' : 'safe';
  return { ok: true, verdict, subjects, classes: missed.length, teachingDays, closedDays: skipped };
}

/**
 * The best times to go home in the next `horizon` days: trips of 3 to 10
 * days that lean on Sundays, holidays and breaks, ranked by days away per
 * class missed, keeping every known subject at or above the target. Up to
 * `limit` trips that don't overlap.
 */
export function suggestLeaves(timetable, rows, fromYmd, { target = 75, closed = new Set(), horizon = 60, limit = 3 } = {}) {
  const from = parse(fromYmd);
  if (!Number.isFinite(from) || !(timetable ?? []).length) return [];
  const candidates = [];
  for (let s = 0; s < horizon; s += 1) {
    for (const length of [3, 4, 5, 6, 7, 9, 10]) {
      const start = from + s * DAY_MS;
      const end = start + (length - 1) * DAY_MS;
      let restDays = 0;
      for (let ms = start; ms <= end; ms += DAY_MS) if ((new Date(ms).getUTCDay() || 7) === 7 || closed.has(ymdOf(ms))) restDays += 1;
      if (!restDays) continue;
      const plan = leavePlan(timetable, rows, ymdOf(start), ymdOf(end), { target, closed });
      if (!plan.ok || plan.classes === 0 || plan.verdict === 'risky') continue;
      candidates.push({ from: ymdOf(start), to: ymdOf(end), days: length, classes: plan.classes, restDays, score: length / plan.classes, verdict: plan.verdict });
    }
  }
  candidates.sort((a, b) => b.score - a.score || b.days - a.days || a.from.localeCompare(b.from));
  const picked = [];
  for (const c of candidates) {
    if (picked.some(p => !(c.to < p.from || c.from > p.to))) continue;
    picked.push(c);
    if (picked.length >= limit) break;
  }
  return picked.sort((a, b) => a.from.localeCompare(b.from)).map(({ score, ...rest }) => rest);
}
