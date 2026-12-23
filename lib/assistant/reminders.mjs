/**
 * Which reminders are due right now. Pure: the caller passes the clock and the
 * ids already sent, and shows whatever comes back. All times are IST.
 *
 * - a class: 10 minutes before it starts (from the timetable)
 * - an exam: at 8 pm the evening before, and 60 minutes before it starts
 * - study tasks: at 7 pm, if any due today are still open
 * - the week ahead: Sunday at 7 pm (lib/assistant/weekly-summary.mjs)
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

export function dueReminders({ timetable = [], exams = [], tasks = [], now = Date.now(), sent = {} }) {
  const out = [];
  const { ymd, iso, minutes } = istParts(now);
  const push = (id, title, body, href) => { if (!sent[id]) out.push({ id, title, body, href }); };

  for (const slot of timetable) {
    if (!slot || Number(slot.day) !== iso) continue;
    const start = toMinutes(slot.start);
    if (start === null) continue;
    const lead = start - minutes;
    if (lead > 0 && lead <= 10) {
      push(`class:${ymd}:${slot.id ?? slot.subject}:${slot.start}`, `${slot.subject} at ${clock(start)}`, [slot.kind && slot.kind !== 'lecture' ? slot.kind : null, slot.room ? `Room ${slot.room}` : null, `starts in ${lead} min`].filter(Boolean).join(' · '), '/timetable');
    }
  }

  for (const exam of exams) {
    const startMs = new Date(exam?.startsAt).getTime();
    if (!Number.isFinite(startMs) || startMs <= now) continue;
    const at = istParts(startMs);
    const name = String(exam.title ?? 'Exam').split(' · ')[0];
    const where = exam.venue ? `, ${exam.venue}` : '';
    const lead = Math.round((startMs - now) / 60_000);
    if (lead <= 60) push(`exam-hour:${exam.id ?? exam.title}:${exam.startsAt}`, `${name} in ${lead} min`, `Starts ${clock(at.minutes)}${where}. Carry your ID card.`, '/exams');
    const tomorrow = istParts(now + 86_400_000).ymd;
    if (at.ymd === tomorrow && minutes >= 20 * 60) push(`exam-eve:${exam.id ?? exam.title}:${exam.startsAt}`, `${name} tomorrow at ${clock(at.minutes)}`, `Final review tonight${where ? ` · ${exam.venue}` : ''}. Sleep on time.`, '/exams?tab=study');
  }

  // Sunday evening: the week ahead.
  if (iso === 7 && minutes >= 19 * 60) {
    const summary = weeklySummary({ tasks, exams, timetable, now });
    if (summary.hasAnything) push(`week:${ymd}`, 'Your week ahead', weekAheadLine(summary), '/dashboard#week');
  }

  if (minutes >= 19 * 60) {
    const open = tasks.filter(task => task && !task.completed && task.dueDate === ymd);
    if (open.length) push(`tasks:${ymd}`, `${open.length} study task${open.length === 1 ? '' : 's'} due today`, open.slice(0, 2).map(task => task.title).join(' · ').slice(0, 120), '/exams?tab=study');
  }
  return out;
}
