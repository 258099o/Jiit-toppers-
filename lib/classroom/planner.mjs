/**
 * Turns Google Classroom work into things the rest of JIIT Toppers uses:
 * study-plan tasks and calendar events. Pure, so it is tested on its own
 * (tests/classroom-planner.test.mjs).
 */

const IST_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });

/** The due day as YYYY-MM-DD in India time, or '' for undated work. */
export function istDay(iso) {
  if (!iso) return '';
  const at = new Date(iso);
  return Number.isNaN(at.getTime()) ? '' : IST_DAY.format(at);
}

export const taskIdFor = workId => `classroom:${workId}`;

/**
 * Study-plan tasks for the work still to turn in, skipping any already in the
 * plan (by id), so adding twice changes nothing.
 */
export function classroomTasks(work, existing = [], now = new Date()) {
  const have = new Set(existing.map(task => task.id));
  const createdAt = now.toISOString();
  return work
    .filter(item => item.state !== 'done' && !have.has(taskIdFor(item.id)))
    .map(item => ({
      id: taskIdFor(item.id),
      title: `${item.title} · ${item.course}`.slice(0, 160),
      dueDate: istDay(item.due),
      completed: false,
      createdAt,
    }));
}

const escape = value => String(value ?? '')
  .replace(/\\/g, '\\\\')
  .replace(/\r?\n/g, '\\n')
  .replace(/,/g, '\\,')
  .replace(/;/g, '\\;');

const stamp = date => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

/** Lines longer than 75 octets are folded, as calendar apps expect. */
function fold(line) {
  if (line.length <= 74) return line;
  const parts = [];
  for (let i = 0; i < line.length; i += 73) parts.push((i ? ' ' : '') + line.slice(i, i + 73));
  return parts.join('\r\n');
}

/**
 * A calendar file with one event per dated assignment still to turn in, each
 * ending at its due time and reminding a day before. Undated and turned-in
 * work is left out.
 */
export function classroomIcs(work, now = new Date()) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//JIIT Toppers//Classroom//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Classroom deadlines'];
  for (const item of work) {
    if (item.state === 'done' || !item.due) continue;
    const due = new Date(item.due);
    if (Number.isNaN(due.getTime())) continue;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${escape(item.id)}@classroom.jiit-toppers`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(new Date(due.getTime() - 30 * 60_000))}`,
      `DTEND:${stamp(due)}`,
      fold(`SUMMARY:${escape(`Due: ${item.title}`)}`),
      fold(`DESCRIPTION:${escape(`${item.course}\n${item.link}`)}`),
      fold(`URL:${item.link}`),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:-P1D',
      fold(`DESCRIPTION:${escape(`Due tomorrow: ${item.title}`)}`),
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
