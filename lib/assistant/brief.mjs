/**
 * The automatic side of the site: a daily brief worked out from what the
 * student's device already holds (timetable, JIIT record, attendance history,
 * study tasks, Classroom work), and a revision plan built from their own
 * datesheet with more sessions for the subjects they are weaker in.
 * Pure functions, so the dashboard, Exams and Topper all agree.
 */
import { forecastAttendance } from '../attendance/forecast.mjs';
import { GRADE_POINTS, learnGrades, predictGradeAuto } from '../academics/predict.mjs';

const DAY_MS = 86_400_000;
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const isoWeekday = (ymd) => ((new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
const toMinutes = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm ?? '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const fmt12 = (hhmm) => {
  const mins = toMinutes(hhmm);
  if (mins === null) return hhmm;
  const h = Math.floor(mins / 60);
  return `${((h + 11) % 12) + 1}:${String(mins % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};
const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Upcoming exam papers from the synced datesheet, soonest first. */
export function upcomingExams(record, today) {
  return (record?.exams?.events ?? [])
    .flatMap(event => (event.slots ?? []).map(slot => ({ ...slot, event: event.name })))
    .filter(slot => slot.date && slot.date >= today)
    .sort((a, b) => `${a.date} ${a.start ?? ''}`.localeCompare(`${b.date} ${b.start ?? ''}`));
}

/** How strong the student is in a subject, 0 (weak) to 10, from their marks or learnt grades. */
function strength(subject, record, model) {
  const marks = (record?.marks?.rows ?? []).filter(r => (subject.code && r.code === subject.code) || norm(r.subject) === norm(subject.name));
  const done = marks.filter(r => r.obtained != null && r.full);
  if (done.length) return (done.reduce((a, r) => a + r.obtained, 0) / done.reduce((a, r) => a + r.full, 0)) * 10;
  const auto = model ? predictGradeAuto(subject, model) : null;
  return auto ? GRADE_POINTS[auto.grade] : 7;
}

/**
 * A revision plan from the datesheet: every paper in the next `horizon` days
 * gets study sessions on the days before it, weaker subjects more of them,
 * never more than `perDay` sessions a day, and the evening before each paper
 * is a final review of that subject.
 * @returns {Array<{ title: string, dueDate: string, subject: string }>}
 */
export function autoRevisionPlan({ record, today, horizon = 21, perDay = 2 }) {
  const exams = upcomingExams(record, today).filter(e => daysBetween(today, e.date) <= horizon && daysBetween(today, e.date) >= 1);
  if (!exams.length) return [];
  const cards = record?.gradeCards?.semesters ?? [];
  const model = cards.length ? learnGrades(cards) : null;
  const load = new Map();
  const tasks = [];
  const add = (date, title, subject) => {
    if ((load.get(date) ?? 0) >= perDay) return false;
    load.set(date, (load.get(date) ?? 0) + 1);
    tasks.push({ title: title.slice(0, 120), dueDate: date, subject });
    return true;
  };
  // Final reviews first: the day before each paper.
  for (const e of exams) add(addDays(e.date, -1), `Final review: ${e.name}`, e.name);
  // Weakest first so they get the free days.
  const ranked = exams
    .map(e => ({ ...e, power: strength({ code: e.code, name: e.name }, record, model) }))
    .sort((a, b) => a.power - b.power || a.date.localeCompare(b.date));
  for (const e of ranked) {
    const sessions = e.power < 6 ? 4 : e.power < 8 ? 3 : 2;
    const free = daysBetween(today, e.date) - 1;
    let placed = 0;
    for (let back = 2; back <= free && placed < sessions; back++) {
      const date = addDays(e.date, -back);
      if (date < today) break;
      if (add(date, `Revise ${e.name} (${placed === 0 ? 'weak topics first' : placed === 1 ? 'past papers' : 'notes and formulas'})`, e.name)) placed++;
    }
  }
  return tasks.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title));
}

/**
 * Up to six things worth knowing today, most urgent first.
 * @returns {Array<{ id: string, tone: 'urgent' | 'warn' | 'info' | 'good', text: string, href: string }>}
 */
export function dailyBrief({ record = null, timetable = [], tasks = [], history = null, classroom = [], today, nowMinutes = 9 * 60, target = 75 }) {
  const items = [];
  const push = (id, tone, text, href, rank) => items.push({ id, tone, text, href, rank });

  // Classes today: the next one, or a summary of the day.
  const todays = timetable.filter(c => c.day === isoWeekday(today)).sort((a, b) => (toMinutes(a.start) ?? 0) - (toMinutes(b.start) ?? 0));
  const next = todays.find(c => (toMinutes(c.end) ?? 0) > nowMinutes);
  if (next) {
    const starts = toMinutes(next.start) ?? 0;
    const now = starts <= nowMinutes;
    push('class', now ? 'info' : 'info', `${now ? 'Now' : `Next at ${fmt12(next.start)}`}: ${next.subject}${next.room ? ` in ${next.room}` : ''}${todays.length > 1 ? ` (${todays.length} classes today)` : ''}.`, '/timetable', now ? 2 : 4);
  } else if (todays.length) {
    push('class', 'good', `Classes are done for today.`, '/timetable', 9);
  }

  // Exams in the next fortnight.
  const exams = upcomingExams(record, today);
  const soon = exams.filter(e => daysBetween(today, e.date) <= 14);
  if (soon.length) {
    const e = soon[0];
    const d = daysBetween(today, e.date);
    push('exam', d <= 2 ? 'urgent' : 'warn', `${e.name} exam ${d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`}${e.room ? `, room ${e.room}` : ''}${soon.length > 1 ? `; ${soon.length - 1} more in the next two weeks` : ''}.`, '/exams?tab=study', d <= 2 ? 0 : 3);
  }

  // Attendance: below target now, or heading below by semester end.
  const subjects = record?.attendance?.subjects ?? [];
  const low = subjects.filter(s => s.held > 0 && s.attended != null && (s.attended / s.held) * 100 < target).sort((a, b) => a.attended / a.held - b.attended / b.held);
  if (low.length) {
    const s = low[0];
    const need = Math.max(0, Math.ceil((target * s.held - 100 * s.attended) / (100 - target)));
    push('attendance', 'urgent', `${s.name} attendance is ${((s.attended / s.held) * 100).toFixed(1)}%. Attend the next ${need} ${need === 1 ? 'class' : 'classes'} to reach ${target}%${low.length > 1 ? `; ${low.length - 1} other subject${low.length > 2 ? 's are' : ' is'} below too` : ''}.`, '/portal', 1);
  } else if (history?.days) {
    const slipping = subjects
      .map(s => {
        const key = (s.code || s.name || '').trim().slice(0, 40);
        const series = Object.entries(history.days).sort(([a], [b]) => a.localeCompare(b)).flatMap(([date, map]) => (map[key] ? [{ date, attended: map[key][0], held: map[key][1] }] : []));
        return { s, f: forecastAttendance(series, { today, target }) };
      })
      .filter(x => x.f && !x.f.onTrack);
    if (slipping.length) push('attendance', 'warn', `${slipping[0].s.name} is heading for ${slipping[0].f.projected}% by semester end at your recent pace.`, '/portal', 2);
    else if (subjects.length) push('attendance', 'good', `Attendance is above ${target}% in every subject.`, '/portal', 8);
  }

  // Study tasks: overdue and due today.
  const open = tasks.filter(t => !t.completed && t.dueDate);
  const overdue = open.filter(t => t.dueDate < today);
  const dueToday = open.filter(t => t.dueDate === today);
  if (overdue.length) push('tasks', 'warn', `${overdue.length} study ${overdue.length === 1 ? 'task is' : 'tasks are'} overdue, starting with “${overdue.sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0].title}”.`, '/exams?tab=study', 3);
  if (dueToday.length) push('today', 'info', `Today’s plan: ${dueToday.slice(0, 3).map(t => t.title).join(', ')}${dueToday.length > 3 ? ` and ${dueToday.length - 3} more` : ''}.`, '/exams?tab=study', 4);

  // Classroom work due within three days.
  const due = classroom.filter(w => w.due && daysBetween(today, w.due.slice(0, 10)) >= 0 && daysBetween(today, w.due.slice(0, 10)) <= 3);
  if (due.length) push('classroom', 'warn', `${due.length} Classroom ${due.length === 1 ? 'assignment is' : 'assignments are'} due within three days: ${due[0].title}${due[0].course ? ` (${due[0].course})` : ''}.`, '/classroom', 2);

  // Nothing planned but an exam is coming: offer the automatic plan.
  if (soon.length && !open.length) push('plan', 'info', 'You have no revision plan yet. One tap builds one from your datesheet.', '/exams?tab=study', 5);

  return items.sort((a, b) => a.rank - b.rank).slice(0, 6).map(({ rank: _rank, ...item }) => item);
}
