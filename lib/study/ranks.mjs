/**
 * Study ranks and weekly quests from the focus log. Everything is computed
 * from the student's own sessions; nothing is compared with other people.
 */
export const RANKS = [
  { name: 'Page', hours: 0 },
  { name: 'Squire', hours: 5 },
  { name: 'Knight', hours: 20 },
  { name: 'Baron', hours: 50 },
  { name: 'Earl', hours: 100 },
  { name: 'Duke', hours: 200 },
  { name: 'Sovereign', hours: 400 },
];

const total = (log) => (log ?? []).reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);

/** Current rank, the next one and progress towards it (0..1). */
export function rankFor(log) {
  const hours = total(log) / 60;
  let index = 0;
  for (let i = 0; i < RANKS.length; i += 1) if (hours >= RANKS[i].hours) index = i;
  const current = RANKS[index];
  const next = RANKS[index + 1] ?? null;
  const progress = next ? Math.min(1, (hours - current.hours) / (next.hours - current.hours)) : 1;
  return { hours: Math.round(hours * 10) / 10, current, next, progress, hoursToNext: next ? Math.max(0, Math.round((next.hours - hours) * 10) / 10) : 0 };
}

/** Monday (yyyy-mm-dd) of the week containing `today`. */
export function weekStart(today) {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** This week's quests with progress. */
export function weeklyQuests(log, today) {
  const from = weekStart(today);
  const week = (log ?? []).filter((s) => s.date >= from && s.date <= today);
  const minutes = total(week);
  const days = new Set(week.map((s) => s.date)).size;
  const subjects = new Set(week.map((s) => s.subject)).size;
  const longest = week.reduce((max, s) => Math.max(max, s.minutes), 0);
  const quest = (id, title, value, goal, unit) => ({ id, title, value: Math.min(value, goal), goal, unit, done: value >= goal });
  return [
    quest('hours', 'Study 6 hours this week', Math.floor(minutes / 60), 6, 'h'),
    quest('days', 'Study on 4 different days', days, 4, 'days'),
    quest('subjects', 'Cover 3 subjects', subjects, 3, 'subjects'),
    quest('deep', 'One 50-minute focus round', longest >= 50 ? 1 : 0, 1, 'round'),
  ];
}
