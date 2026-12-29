import { attendanceRisk } from './history.mjs';

const classes = n => `${n} class${n === 1 ? '' : 'es'}`;
/** One decimal, rounded down, so 74.96% is never shown as a passing 75%. */
export const shownPercent = pct => `${(Math.floor(pct * 10 + 1e-9) / 10).toFixed(1)}%`;

/** Where one subject stands against its target, in words as well as numbers. Null when no class was held. */
export function standing({ held, attended }, target = 75) {
  const groups = attendanceRisk([{ held, attended }], target);
  const row = groups.below[0] ?? groups.atRisk[0] ?? groups.safe[0];
  if (!row) return null;
  const base = { pct: row.pct, canMiss: row.canMiss, mustAttend: row.mustAttend };
  if (groups.below.length) {
    return { ...base, status: 'below', label: `Below ${target}%`, advice: row.mustAttend === null ? `${target}% can no longer be reached.` : `Attend the next ${classes(row.mustAttend)} in a row to reach ${target}%.` };
  }
  if (groups.atRisk.length) return { ...base, status: 'limit', label: 'At the limit', advice: `Missing the next class takes you below ${target}%.` };
  return { ...base, status: 'safe', label: 'Safe', advice: `You can miss ${classes(row.canMiss)} and stay at ${target}% or above.` };
}

/** Every subject with its standing, the ones that need attention first, and the total across them. */
export function attendanceOverview(subjects, target = 75) {
  const order = { below: 0, limit: 1, safe: 2 };
  const rows = subjects
    .map(subject => ({ ...subject, standing: standing(subject, subject.target ?? target) }))
    .filter(row => row.standing)
    .sort((a, b) => order[a.standing.status] - order[b.standing.status] || a.standing.pct - b.standing.pct);
  const held = rows.reduce((sum, row) => sum + row.held, 0);
  const attended = rows.reduce((sum, row) => sum + row.attended, 0);
  const count = status => rows.filter(row => row.standing.status === status).length;
  const below = count('below');
  const limit = count('limit');
  const subjectsWord = n => `${n} subject${n === 1 ? '' : 's'}`;
  const summary = below ? `${subjectsWord(below)} below target${limit ? `, ${limit} at the limit` : ''}.`
    : limit ? `${subjectsWord(limit)} at the limit. One missed class takes ${limit === 1 ? 'it' : 'them'} below target.`
      : rows.length ? 'Every subject is safe.' : 'No classes counted yet.';
  return { rows, held, attended, pct: held ? (attended / held) * 100 : null, below, limit, summary };
}
