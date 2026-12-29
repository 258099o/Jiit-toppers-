/** Exams first, then what happens only that day, then long ranges. */
const rank = e => (e.kind === 'exam' ? 0 : !e.end || e.end === e.start ? 1 : 2);

/**
 * Places one week's entries as bars: each runs from its first to its last day
 * in that week, in the highest free lane. What does not fit in `maxLanes` is
 * counted per day in `more`.
 * @param {readonly string[]} days seven `YYYY-MM-DD` days in order
 */
export function layoutWeek(days, entries, maxLanes = 3) {
  const first = days[0];
  const last = days[days.length - 1];
  const more = days.map(() => 0);
  const lanes = [];
  const bars = [];
  const week = entries.filter(e => e.start <= last && (e.end ?? e.start) >= first)
    .sort((a, b) => rank(a) - rank(b) || a.start.localeCompare(b.start) || (b.end ?? b.start).localeCompare(a.end ?? a.start));
  for (const entry of week) {
    const end = entry.end ?? entry.start;
    const from = Math.max(0, days.indexOf(entry.start));
    const to = end >= last ? days.length - 1 : days.indexOf(end);
    let lane = 0;
    while (lane < maxLanes && lanes[lane]?.slice(from, to + 1).some(Boolean)) lane += 1;
    if (lane === maxLanes) {
      for (let i = from; i <= to; i += 1) more[i] += 1;
      continue;
    }
    lanes[lane] ??= days.map(() => false);
    lanes[lane].fill(true, from, to + 1);
    bars.push({ entry, from, to, lane, starts: entry.start >= first, ends: end <= last });
  }
  return { bars, more, lanes: lanes.length };
}
