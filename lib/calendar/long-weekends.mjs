/**
 * Long weekends from the official holiday list: runs of three or more days
 * off, plus "bridge" days where taking one day off joins a holiday to a
 * weekend. Saturday counts as a day off only if the student has no Saturday
 * classes in their timetable. See tests/long-weekends.test.mjs.
 */
const addDays = (ymd, n) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const weekday = (ymd) => new Date(`${ymd}T00:00:00Z`).getUTCDay(); // 0 Sunday

export function longWeekends(holidays, fromYmd, { saturdayOff = true, untilYmd, breaks = [] } = {}) {
  const holidayOn = new Map();
  for (const h of holidays) for (let d = h.start; d <= (h.end ?? h.start); d = addDays(d, 1)) holidayOn.set(d, h.title);
  const off = (d) => holidayOn.has(d) || weekday(d) === 0 || (saturdayOff && weekday(d) === 6);
  const end = untilYmd ?? addDays(fromYmd, 400);
  const out = [];
  const seen = new Set();
  for (const h of holidays) {
    if ((h.end ?? h.start) < fromYmd || h.start > end) continue;
    // Grow the run of days off around this holiday.
    let a = h.start;
    while (off(addDays(a, -1))) a = addDays(a, -1);
    let b = h.end ?? h.start;
    while (off(addDays(b, 1))) b = addDays(b, 1);
    const days = Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5) + 1;
    const key = `${a}:${b}`;
    if (days >= 3 && !seen.has(key)) {
      seen.add(key);
      out.push({ start: a, end: b, days, holidays: holidayTitles(a, b), bridge: null });
      continue;
    }
    // One working day between this holiday and a weekend: a bridge.
    for (const [gap, from, to] of [[addDays(a, -1), null, a], [addDays(b, 1), b, null]]) {
      if (off(gap)) continue;
      let s = from ? a : gap;
      let e = to ? b : gap;
      while (off(addDays(s, -1))) s = addDays(s, -1);
      while (off(addDays(e, 1))) e = addDays(e, 1);
      const total = Math.round((Date.parse(`${e}T00:00:00Z`) - Date.parse(`${s}T00:00:00Z`)) / 864e5) + 1;
      const bkey = `${s}:${e}`;
      if (total >= 4 && !seen.has(bkey) && s >= fromYmd) {
        seen.add(bkey);
        out.push({ start: s, end: e, days: total, holidays: holidayTitles(s, e), bridge: gap });
      }
    }
  }
  function holidayTitles(s, e) {
    const titles = [];
    for (let d = s; d <= e; d = addDays(d, 1)) { const t = holidayOn.get(d); if (t && !titles.includes(t)) titles.push(t); }
    return titles;
  }
  // A plain long weekend inside a longer bridge window is already described by it.
  // Windows inside an official break (winter vacation, for example) need no planning.
  const inBreak = (w) => breaks.some(b => b.start <= w.start && (b.end ?? b.start) >= w.end);
  const kept = out.filter(w => !inBreak(w) && (w.bridge || !out.some(o => o.bridge && o.start <= w.start && o.end >= w.end)));
  return kept.filter(w => w.end >= fromYmd).sort((x, y) => x.start.localeCompare(y.start));
}
