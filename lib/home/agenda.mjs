/**
 * The home page's two pictures of time, built from the student's own data.
 * Pure: the caller passes the clock. All dates and times are IST.
 *
 * - dayTimeline: today's classes placed on the college day (8 am to 6 pm,
 *   stretched if a class runs outside it), with where "now" falls.
 * - buildAgenda: the next week, one dated list merging exams, Classroom
 *   deadlines, study tasks and JIIT calendar dates.
 */
const IST = 5.5 * 3_600_000;
const pad = n => String(n).padStart(2, '0');
const toMinutes = hhmm => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm ?? '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

export function istClock(ms) {
  const d = new Date(ms + IST);
  return { ymd: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, iso: d.getUTCDay() || 7, minute: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const dayLabel = (ymd, today) => {
  if (ymd === today) return 'Today';
  if (ymd === addDays(today, 1)) return 'Tomorrow';
  return new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
};
export const clock12 = minute => `${((Math.floor(minute / 60) + 11) % 12) + 1}:${pad(minute % 60)} ${minute < 720 ? 'am' : 'pm'}`;

export function dayTimeline(slots, iso, minute) {
  const today = (slots ?? []).map(s => ({ ...s, from: toMinutes(s.start), to: toMinutes(s.end) })).filter(s => Number(s.day) === iso && s.from !== null && s.to !== null && s.to > s.from).sort((a, b) => a.from - b.from);
  const start = Math.min(8 * 60, ...today.map(s => s.from));
  const end = Math.max(18 * 60, ...today.map(s => s.to));
  const at = m => Math.round(((m - start) / (end - start)) * 1000) / 10;
  const blocks = today.map(s => ({ id: s.id ?? `${s.subject}-${s.start}`, subject: s.subject, room: s.room ?? '', kind: s.kind ?? 'lecture', start: s.from, end: s.to, left: at(s.from), width: at(s.to) - at(s.from), state: minute >= s.to ? 'done' : minute >= s.from ? 'now' : 'later' }));
  const hours = [];
  for (let h = Math.ceil(start / 60); h * 60 <= end; h += 2) hours.push({ label: `${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}`, left: at(h * 60) });
  return { blocks, hours, now: minute >= start && minute <= end ? at(minute) : null, current: blocks.find(b => b.state === 'now') ?? null, next: blocks.find(b => b.state === 'later') ?? null, remaining: blocks.filter(b => b.state !== 'done').length };
}

export function buildAgenda({ exams = [], tasks = [], assignments = [], calendar = [], now = Date.now(), days = 7 } = {}) {
  const { ymd: today } = istClock(now);
  const last = addDays(today, days - 1);
  const items = [];
  const add = (ymd, item) => { if (ymd >= today && ymd <= last) items.push({ ymd, ...item }); };

  for (const exam of exams) {
    const ms = Date.parse(exam?.startsAt);
    if (!Number.isFinite(ms) || ms < now - 3 * 3_600_000) continue;
    const at = istClock(ms);
    const [name, event] = String(exam.title ?? 'Exam').split(' · ');
    add(at.ymd, { kind: 'exam', sort: at.minute, title: name, time: clock12(at.minute), meta: [event, exam.venue].filter(Boolean).join(', '), href: '/exams' });
  }
  for (const work of assignments) {
    if (!work || work.state === 'done' || !work.due) continue;
    const ms = Date.parse(work.due);
    if (!Number.isFinite(ms) || ms < now) continue;
    const at = istClock(ms);
    add(at.ymd, { kind: 'deadline', sort: at.minute, title: work.title, time: `due ${clock12(at.minute)}`, meta: work.course ?? '', href: work.link || '/classroom' });
  }
  for (const task of tasks) {
    if (!task || task.completed || !task.dueDate) continue;
    add(task.dueDate, { kind: 'task', sort: 24 * 60, title: task.title, time: '', meta: 'Study task', href: '/exams?tab=study' });
  }
  for (const entry of calendar) {
    if (!entry?.start || entry.start < today) continue;
    const ends = entry.end && entry.end !== entry.start ? `until ${dayLabel(entry.end, today)}` : '';
    add(entry.start, { kind: entry.kind === 'holiday' || entry.kind === 'break' ? 'off' : 'jiit', sort: -1, title: entry.title, time: '', meta: ends || 'JIIT calendar', href: '/calendar' });
  }

  const groups = [];
  for (const item of items.sort((a, b) => a.ymd.localeCompare(b.ymd) || a.sort - b.sort)) {
    let group = groups.at(-1);
    if (!group || group.ymd !== item.ymd) { group = { ymd: item.ymd, label: dayLabel(item.ymd, today), items: [] }; groups.push(group); }
    const { ymd: _ymd, sort: _sort, ...rest } = item;
    group.items.push(rest);
  }
  return groups;
}
