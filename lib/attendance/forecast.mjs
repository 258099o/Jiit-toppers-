/**
 * Projects a subject's attendance to the end of the semester from the
 * student's own sync history: how many classes it runs per day so far, and
 * how often they have attended lately (recent classes weigh more, smoothed
 * towards their overall rate so one missed day doesn't swing it).
 */

const DAY = 86_400_000;
const days = (a, b) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / DAY));

/** JIIT's teaching usually ends early December (odd semester) and mid May (even). */
export function semesterEnd(today) {
  const d = new Date(`${today}T00:00:00Z`);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  if (m >= 6) return `${y}-12-05`;
  return `${y}-05-15`;
}

/**
 * @param {Array<{ date: string, held: number, attended: number }>} series oldest first
 * @param {{ today: string, end?: string, target?: number }} options
 */
export function forecastAttendance(series, { today, end = semesterEnd(today), target = 75 } = {}) {
  const rows = (series ?? []).filter(r => Number.isFinite(r?.held) && Number.isFinite(r?.attended) && r.held > 0).sort((a, b) => a.date.localeCompare(b.date));
  if (!rows.length) return null;
  const last = rows.at(-1);
  const overall = last.attended / last.held;
  const left = days(today, end);

  // Classes per day: from the span of the history, else a typical 3 a week.
  const first = rows[0];
  const span = days(first.date, last.date);
  const perDay = span >= 7 && last.held > first.held ? (last.held - first.held) / span : 3 / 7;

  // Recent attendance rate (last ~3 weeks), smoothed towards the overall rate.
  const since = rows.find(r => days(r.date, last.date) <= 21) ?? first;
  const recentHeld = last.held - since.held;
  const recentAttended = last.attended - since.attended;
  const k = 6; // pseudo-classes of prior
  const rate = (recentAttended + overall * k) / (Math.max(0, recentHeld) + k);

  const coming = Math.round(perDay * left);
  const held = last.held + coming;
  const attended = last.attended + rate * coming;
  const projected = Math.round((attended / held) * 1000) / 10;
  // Classes to attend from now on to end at the target.
  const need = Math.max(0, Math.ceil((target / 100) * held - last.attended));
  return {
    now: Math.round(overall * 1000) / 10,
    projected,
    classesLeft: coming,
    rate: Math.round(rate * 1000) / 10,
    onTrack: projected >= target,
    needOfLeft: coming ? { attend: Math.min(need, coming), outOf: coming, possible: need <= coming } : null,
  };
}
