/**
 * The weekly summary: how the past seven days went (overall attendance and
 * each subject's change, study tasks due and done) and what the next seven
 * hold (classes, exams, tasks due), from the student's own data on this
 * device. Pure: see tests/weekly-summary.test.mjs.
 */
import { classesToRecover } from '../attendance/leave-plan.mjs';

const DAY = 86_400_000;
const IST = 5.5 * 3_600_000;
const ymdOf = ms => new Date(ms + IST).toISOString().slice(0, 10);
const shortDate = ymd => new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const isoDayOf = ms => new Date(ms + IST).getUTCDay() || 7;

/** Overall attendance (all subjects together) on the latest record on or before `ymd`. */
function overallOn(history, ymd) {
  const latest = new Map();
  for (const date of Object.keys(history?.days ?? {}).sort()) {
    if (date > ymd) break;
    for (const [key, [held, attended, name]] of Object.entries(history.days[date])) latest.set(key, { key, name, held, attended });
  }
  const rows = [...latest.values()].filter(r => r.held > 0);
  const held = rows.reduce((n, r) => n + r.held, 0);
  const attended = rows.reduce((n, r) => n + r.attended, 0);
  return { rows, pct: held ? (attended / held) * 100 : null };
}

export function weeklySummary({ history = null, tasks = [], exams = [], timetable = [], closed = new Set(), now = Date.now() } = {}) {
  const today = ymdOf(now);
  const weekAgo = ymdOf(now - 7 * DAY);
  const weekAhead = ymdOf(now + 7 * DAY);

  const nowAtt = overallOn(history, today);
  const thenAtt = overallOn(history, weekAgo);
  const before = new Map(thenAtt.rows.map(r => [r.key, (r.attended / r.held) * 100]));
  const subjects = nowAtt.rows
    .map(r => {
      const pct = (r.attended / r.held) * 100;
      const was = before.get(r.key);
      return { name: r.name, pct, change: was === undefined ? null : Math.round((pct - was) * 10) / 10, recover: classesToRecover(r.attended, r.held, history?.target ?? 75) };
    })
    .sort((a, b) => (a.change ?? 0) - (b.change ?? 0));
  const target = history?.target ?? 75;
  const attendance = nowAtt.pct === null ? null : {
    pct: nowAtt.pct,
    change: thenAtt.pct === null ? null : Math.round((nowAtt.pct - thenAtt.pct) * 10) / 10,
    dropped: subjects.filter(s => s.change !== null && s.change < 0),
    below: subjects.filter(s => s.pct < target).map(s => s.name),
    target,
  };

  const valid = (tasks ?? []).filter(t => t && typeof t.dueDate === 'string' && t.dueDate);
  const pastDue = valid.filter(t => t.dueDate > weekAgo && t.dueDate <= today);
  const tasksPast = { due: pastDue.length, done: pastDue.filter(t => t.completed).length, open: pastDue.filter(t => !t.completed).map(t => t.title) };
  const tasksNext = valid.filter(t => !t.completed && t.dueDate > today && t.dueDate <= weekAhead).length;

  const examsNext = (exams ?? [])
    .map(e => ({ title: String(e?.title ?? 'Exam').split(' · ')[0], at: new Date(e?.startsAt).getTime() }))
    .filter(e => Number.isFinite(e.at) && e.at > now && e.at <= now + 7 * DAY)
    .sort((a, b) => a.at - b.at)
    .map(e => ({ title: e.title, date: ymdOf(e.at) }));

  let classesNext = 0;
  let closedNext = 0;
  const busiest = { day: null, classes: 0 };
  for (let i = 1; i <= 7; i += 1) {
    const ms = now + i * DAY;
    const day = isoDayOf(ms);
    if (day === 7) continue;
    if (closed.has(ymdOf(ms))) { closedNext += 1; continue; }
    const count = (timetable ?? []).filter(s => s.day === day).length;
    classesNext += count;
    if (count > busiest.classes) { busiest.day = ymdOf(ms); busiest.classes = count; }
  }

  // What to do about it, most urgent first.
  const nextSteps = [];
  for (const s of subjects.filter(x => x.recover).sort((a, b) => a.pct - b.pct).slice(0, 2)) {
    nextSteps.push({ text: `Attend the next ${s.recover} ${s.name} class${s.recover === 1 ? '' : 'es'} in a row to get back to ${target}%.`, href: '/portal' });
  }
  if (examsNext.length) nextSteps.push({ text: `Quiz yourself for ${examsNext[0].title} before ${shortDate(examsNext[0].date)}.`, href: '/exams?tab=study#quiz-title' });
  if (tasksPast.open.length) nextSteps.push({ text: `Finish “${tasksPast.open[0]}”${tasksPast.open.length > 1 ? ` and ${tasksPast.open.length - 1} more overdue` : ''}.`, href: '/exams?tab=study' });
  for (const s of subjects.filter(x => !x.recover && x.change !== null && x.change < -2).slice(0, 1)) {
    nextSteps.push({ text: `${s.name} fell ${Math.abs(s.change)} points this week: try not to miss it.`, href: '/timetable' });
  }

  const hasAnything = attendance !== null || tasksPast.due > 0 || tasksNext > 0 || examsNext.length > 0 || classesNext > 0;
  return { today, attendance, tasksPast, tasksNext, examsNext, classesNext, closedNext, nextSteps: nextSteps.slice(0, 3), busiest: busiest.day ? busiest : null, hasAnything };
}

/** One line for a notification: "18 classes, 2 exams and 3 tasks next week." */
export function weekAheadLine(summary) {
  const parts = [];
  if (summary.classesNext) parts.push(`${summary.classesNext} class${summary.classesNext === 1 ? '' : 'es'}`);
  if (summary.examsNext.length) parts.push(`${summary.examsNext.length} exam${summary.examsNext.length === 1 ? '' : 's'}`);
  if (summary.tasksNext) parts.push(`${summary.tasksNext} task${summary.tasksNext === 1 ? '' : 's'} due`);
  if (!parts.length) return 'Nothing on your plan for the next seven days.';
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
  return `${list[0].toUpperCase()}${list.slice(1)} in the next seven days.`;
}
