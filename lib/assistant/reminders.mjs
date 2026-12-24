/**
 * Which reminders are due right now. Pure: the caller passes the clock, the
 * student's own data and the ids already sent, and shows whatever comes back.
 * All times are IST. Each reminder has a stable id, so it is shown once.
 *
 * - the day: at 7 am, how many classes today and the first one
 * - a class: 10 minutes before it starts, with a warning if attendance in it is short
 * - an exam: 3 days before (start revising), the evening before, the morning of, and an hour before
 * - a Classroom assignment: when it is due within a day, and 3 hours before; overdue work at 6 pm
 * - study tasks: at 8 pm for tomorrow's, at 7 pm if today's are still open
 * - the JIIT calendar: the evening before a holiday, break, exam period, result or deadline (deadlines also 3 days before)
 * - flashcards: at 6 pm when five or more are ready to review
 * - the week ahead: Sunday at 7 pm (lib/assistant/weekly-summary.mjs)
 * No class reminders on days JIIT is closed.
 */
import { weekAheadLine, weeklySummary } from './weekly-summary.mjs';

const IST = 5.5 * 3_600_000;
const pad = n => String(n).padStart(2, '0');

function istParts(ms) {
  const d = new Date(ms + IST);
  const ymd = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const iso = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
  return { ymd, iso, minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
const toMinutes = hhmm => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm ?? '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const clock = minutes => { const h = Math.floor(minutes / 60), m = minutes % 60; return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`; };
const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const hoursText = h => (h < 1 ? 'under an hour' : h < 1.5 ? 'about an hour' : `about ${Math.round(h)} hours`);

/** Whether a timetable subject is one of the short-attendance subjects (names differ a little between sources). */
function isShort(subject, short) {
  const s = norm(subject);
  return s.length > 1 && short.some(name => { const n = norm(name); return n && (n === s || n.includes(s) || s.includes(n)); });
}

export function dueReminders({ timetable = [], exams = [], tasks = [], assignments = [], calendar = [], closed = [], short = [], flashcardsDue = 0, now = Date.now(), sent = {} }) {
  const out = [];
  const { ymd, iso, minutes } = istParts(now);
  const tomorrow = istParts(now + 86_400_000).ymd;
  const closedToday = (closed instanceof Set ? closed : new Set(closed)).has(ymd);
  const push = (id, title, body, href) => { if (!sent[id]) out.push({ id, title, body, href }); };

  // Classes: the morning overview and 10 minutes before each.
  const today = closedToday ? [] : timetable.filter(slot => slot && Number(slot.day) === iso && toMinutes(slot.start) !== null).sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  if (today.length && minutes >= 7 * 60 && minutes < 10 * 60) {
    const first = today.find(slot => toMinutes(slot.start) > minutes) ?? null;
    if (first) push(`day:${ymd}`, `${today.length} class${today.length === 1 ? '' : 'es'} today`, `First: ${first.subject} at ${clock(toMinutes(first.start))}${first.room ? `, room ${first.room}` : ''}.`, '/timetable');
  }
  for (const slot of today) {
    const start = toMinutes(slot.start);
    const lead = start - minutes;
    if (lead > 0 && lead <= 10) {
      const warn = isShort(slot.subject, short) ? 'Attendance is short here: don’t skip this one' : null;
      push(`class:${ymd}:${slot.id ?? slot.subject}:${slot.start}`, `${slot.subject} at ${clock(start)}`, [slot.kind && slot.kind !== 'lecture' ? slot.kind : null, slot.room ? `Room ${slot.room}` : null, `starts in ${lead} min`, warn].filter(Boolean).join(' · '), '/timetable');
    }
  }

  // Exams.
  for (const exam of exams) {
    const startMs = new Date(exam?.startsAt).getTime();
    if (!Number.isFinite(startMs) || startMs <= now) continue;
    const at = istParts(startMs);
    const key = `${exam.id ?? exam.title}:${exam.startsAt}`;
    const name = String(exam.title ?? 'Exam').split(' · ')[0];
    const where = exam.venue ? `, ${exam.venue}` : '';
    const lead = Math.round((startMs - now) / 60_000);
    if (lead <= 60) push(`exam-hour:${key}`, `${name} in ${lead} min`, `Starts ${clock(at.minutes)}${where}. Carry your ID card.`, '/exams');
    else if (at.ymd === ymd && minutes >= 6 * 60) push(`exam-day:${key}`, `${name} today at ${clock(at.minutes)}`, `Quick revision of formulas and key points${where}. Carry your ID card.`, '/exams?tab=study');
    if (at.ymd === tomorrow && minutes >= 20 * 60) push(`exam-eve:${key}`, `${name} tomorrow at ${clock(at.minutes)}`, `Final review tonight${where}. Sleep on time.`, '/exams?tab=study');
    if (at.ymd === istParts(now + 3 * 86_400_000).ymd && minutes >= 18 * 60) push(`exam-3d:${key}`, `${name} in 3 days`, 'Start revising now: past papers first, then your weakest topics.', '/exams?tab=study');
  }

  // Classroom work.
  const overdue = [];
  for (const work of assignments) {
    if (!work || work.state === 'done') continue;
    const dueMs = work.due ? Date.parse(work.due) : NaN;
    if (!Number.isFinite(dueMs)) continue;
    if (dueMs <= now) { overdue.push(work); continue; }
    const hours = (dueMs - now) / 3_600_000;
    const key = `${work.id ?? work.title}:${work.due}`;
    const label = `${work.title}${work.course ? ` (${work.course})` : ''}`.slice(0, 110);
    if (hours <= 3) push(`asg-soon:${key}`, `Due in ${hoursText(hours)}: ${work.title}`.slice(0, 120), `${work.course ? `${work.course} · ` : ''}due ${clock(istParts(dueMs).minutes)}. Turn it in on Classroom.`, work.link || '/classroom');
    else if (hours <= 24) push(`asg-day:${key}`, `Due ${istParts(dueMs).ymd === ymd ? 'today' : 'tomorrow'} at ${clock(istParts(dueMs).minutes)}`, label, work.link || '/classroom');
  }
  if (overdue.length && minutes >= 18 * 60) push(`asg-late:${ymd}`, `${overdue.length} Classroom assignment${overdue.length === 1 ? ' is' : 's are'} overdue`, overdue.slice(0, 2).map(w => w.title).join(' · ').slice(0, 120), '/classroom');

  // Study tasks.
  if (minutes >= 19 * 60) {
    const open = tasks.filter(task => task && !task.completed && task.dueDate === ymd);
    if (open.length) push(`tasks:${ymd}`, `${open.length} study task${open.length === 1 ? '' : 's'} due today`, open.slice(0, 2).map(task => task.title).join(' · ').slice(0, 120), '/exams?tab=study');
  }
  if (minutes >= 20 * 60) {
    const next = tasks.filter(task => task && !task.completed && task.dueDate === tomorrow);
    if (next.length) push(`tasks-next:${tomorrow}`, `${next.length} study task${next.length === 1 ? '' : 's'} due tomorrow`, next.slice(0, 2).map(task => task.title).join(' · ').slice(0, 120), '/exams?tab=study');
  }

  // The JIIT calendar.
  const in3 = istParts(now + 3 * 86_400_000).ymd;
  for (const entry of calendar) {
    if (!entry?.start || !entry.title) continue;
    if (entry.start === tomorrow && minutes >= 19 * 60) {
      const off = entry.kind === 'holiday' || entry.kind === 'break';
      push(`cal:${entry.start}:${entry.title}`, `Tomorrow: ${entry.title}`.slice(0, 120), off ? 'No classes. Plan the day, or get ahead on revision.' : entry.kind === 'exam' ? 'Check your datesheet and seat.' : entry.kind === 'deadline' ? 'Last chance: do it today.' : 'From the JIIT academic calendar.', '/calendar');
    }
    if (entry.kind === 'deadline' && entry.start === in3 && minutes >= 18 * 60) push(`cal-3d:${entry.start}:${entry.title}`, `In 3 days: ${entry.title}`.slice(0, 120), 'A JIIT deadline. Don’t leave it to the last day.', '/calendar');
  }

  // Flashcards.
  if (flashcardsDue >= 5 && minutes >= 18 * 60) push(`cards:${ymd}`, `${flashcardsDue} flashcards ready to review`, 'Ten minutes now keeps them from slipping.', '/exams?tab=study');

  // Sunday evening: the week ahead.
  if (iso === 7 && minutes >= 19 * 60) {
    const summary = weeklySummary({ tasks, exams, timetable, now });
    if (summary.hasAnything) push(`week:${ymd}`, 'Your week ahead', weekAheadLine(summary), '/dashboard#week');
  }
  return out;
}
