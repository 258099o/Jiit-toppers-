/**
 * Weekly class timetable: validation, ordering, "now and next", clash
 * detection, CSV import and iCalendar export. Pure functions, no I/O, so the
 * page and the tests share one implementation.
 *
 * Days use ISO numbering: 1 = Monday ... 7 = Sunday. Times are 24-hour "HH:MM"
 * in the student's local time (JIIT runs on India Standard Time).
 */

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const KINDS = ['lecture', 'tutorial', 'lab'];
export const MAX_SLOTS = 120;

const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** Minutes since midnight for "HH:MM", or null when the value is not a valid time. */
export function minutesOf(value) {
  const match = TIME.exec(typeof value === 'string' ? value.trim() : '');
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

const pad = (n) => String(n).padStart(2, '0');
const clock = (minutes) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** ISO weekday (1 = Monday) for a Date in local time. */
export function isoDay(date) {
  return ((date.getDay() + 6) % 7) + 1;
}

/** Accepts 1-7, "Mon", "monday", "THU" and so on. */
export function parseDay(value) {
  if (typeof value === 'number') return Number.isInteger(value) && value >= 1 && value <= 7 ? value : null;
  const text = String(value ?? '').trim().toLowerCase();
  if (/^[1-7]$/.test(text)) return Number(text);
  if (text.length < 3) return null;
  const index = DAYS.findIndex((day) => day.toLowerCase().startsWith(text.slice(0, 3)) && day.toLowerCase().startsWith(text));
  return index === -1 ? null : index + 1;
}

const text = (value, max) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : '');

/**
 * Validates and cleans one class. Returns the cleaned slot or the first problem found.
 * @returns {{ ok: true, slot: object } | { ok: false, reason: string }}
 */
export function normaliseSlot(input) {
  if (!input || typeof input !== 'object') return { ok: false, reason: 'INVALID' };
  const day = parseDay(input.day);
  if (day === null) return { ok: false, reason: 'INVALID_DAY' };
  const start = minutesOf(input.start);
  const end = minutesOf(input.end);
  if (start === null || end === null) return { ok: false, reason: 'INVALID_TIME' };
  if (end <= start) return { ok: false, reason: 'END_BEFORE_START' };
  const subject = text(input.subject, 80);
  if (!subject) return { ok: false, reason: 'NO_SUBJECT' };
  const kind = KINDS.includes(String(input.kind ?? '').toLowerCase()) ? String(input.kind).toLowerCase() : 'lecture';
  const id = typeof input.id === 'string' && /^[\w-]{1,40}$/.test(input.id) ? input.id : `${day}-${clock(start)}-${subject.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`;
  return {
    ok: true,
    slot: {
      id,
      day,
      start: clock(start),
      end: clock(end),
      subject,
      code: text(input.code, 20),
      kind,
      room: text(input.room, 40),
      teacher: text(input.teacher, 60),
    },
  };
}

/** Day order, then start time, then subject. Returns a new array. */
export function sortSlots(slots) {
  return [...slots].sort((a, b) => a.day - b.day || minutesOf(a.start) - minutesOf(b.start) || a.subject.localeCompare(b.subject));
}

export function slotsForDay(slots, day) {
  return sortSlots(slots.filter((slot) => slot.day === day));
}

/**
 * What is on now and what comes next, from a moment in time.
 * `next.inMinutes` counts from `now`, across days and the week boundary.
 */
export function nowAndNext(slots, now = new Date()) {
  const ordered = sortSlots(slots);
  const today = isoDay(now);
  const minute = now.getHours() * 60 + now.getMinutes();
  const current = ordered.find((slot) => slot.day === today && minutesOf(slot.start) <= minute && minute < minutesOf(slot.end)) ?? null;

  let next = null;
  for (let offset = 0; offset < 8 && !next; offset += 1) {
    const day = ((today - 1 + offset) % 7) + 1;
    const candidate = ordered.find((slot) => slot.day === day && (offset > 0 || minutesOf(slot.start) > minute));
    if (candidate) next = { slot: candidate, inMinutes: offset * 1440 + minutesOf(candidate.start) - minute, dayOffset: offset };
  }
  return { current, next };
}

/** Pairs of classes on the same day whose times overlap. */
export function detectClashes(slots) {
  const clashes = [];
  const ordered = sortSlots(slots);
  for (let i = 0; i < ordered.length; i += 1) {
    for (let j = i + 1; j < ordered.length && ordered[j].day === ordered[i].day; j += 1) {
      if (minutesOf(ordered[j].start) < minutesOf(ordered[i].end)) clashes.push([ordered[i].id, ordered[j].id]);
    }
  }
  return clashes;
}

/** Splits one CSV line, honouring double-quoted fields. */
function splitCsv(line) {
  const out = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { field += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { out.push(field); field = ''; }
    else field += ch;
  }
  out.push(field);
  return out.map((value) => value.trim());
}

const COLUMNS = ['day', 'start', 'end', 'subject', 'kind', 'room', 'teacher', 'code'];

/**
 * Reads a timetable CSV. The first row must name the columns; `day`, `start`,
 * `end` and `subject` are required, `kind`, `room`, `teacher` and `code` optional.
 * @returns {{ slots: object[], errors: { line: number, reason: string }[] }}
 */
export function parseTimetableCsv(input) {
  const lines = String(input ?? '').replace(/^\uFEFF/, '').split(/\r?\n/);
  const errors = [];
  const slots = [];
  const headerIndex = lines.findIndex((line) => line.trim() !== '');
  if (headerIndex === -1) return { slots, errors: [{ line: 1, reason: 'EMPTY' }] };
  const header = splitCsv(lines[headerIndex]).map((h) => h.toLowerCase());
  const index = Object.fromEntries(COLUMNS.map((name) => [name, header.indexOf(name)]));
  if (['day', 'start', 'end', 'subject'].some((name) => index[name] === -1)) {
    return { slots, errors: [{ line: headerIndex + 1, reason: 'MISSING_COLUMNS' }] };
  }
  const seen = new Set();
  for (let i = headerIndex + 1; i < lines.length; i += 1) {
    if (!lines[i].trim()) continue;
    if (slots.length >= MAX_SLOTS) { errors.push({ line: i + 1, reason: 'TOO_MANY' }); break; }
    const cells = splitCsv(lines[i]);
    const row = Object.fromEntries(COLUMNS.map((name) => [name, index[name] === -1 ? '' : cells[index[name]] ?? '']));
    const result = normaliseSlot(row);
    if (!result.ok) { errors.push({ line: i + 1, reason: result.reason }); continue; }
    let { id } = result.slot;
    for (let n = 2; seen.has(id); n += 1) id = `${result.slot.id}-${n}`;
    seen.add(id);
    slots.push({ ...result.slot, id });
  }
  return { slots, errors };
}

/** Writes slots back out as CSV in the same column order the importer reads. */
export function toCsv(slots) {
  const quote = (value) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  const rows = sortSlots(slots).map((slot) => [DAYS[slot.day - 1], slot.start, slot.end, slot.subject, slot.kind, slot.room, slot.teacher, slot.code].map((v) => quote(String(v ?? ''))).join(','));
  return [COLUMNS.join(','), ...rows].join('\n');
}

const icsText = (value) => String(value).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Folds iCalendar lines longer than 75 octets (RFC 5545 section 3.1). */
function fold(line) {
  const parts = [];
  let rest = line;
  while (rest.length > 74) {
    parts.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  parts.push(rest);
  return parts.join('\r\n');
}

/**
 * Weekly repeating calendar events for every class, in India Standard Time.
 * @param {object[]} slots
 * @param {{ startDate: string, weeks?: number, stamp?: Date }} options startDate is "YYYY-MM-DD", the first week of term.
 */
export function toIcs(slots, { startDate, weeks = 16, stamp = new Date() }) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(startDate ?? ''));
  if (!match) return { ok: false, reason: 'INVALID_DATE' };
  const first = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(first.getTime())) return { ok: false, reason: 'INVALID_DATE' };
  const count = Math.min(30, Math.max(1, Math.round(weeks)));
  const firstIso = ((first.getUTCDay() + 6) % 7) + 1;
  const ymd = (date) => `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`;
  const dtstamp = `${ymd(stamp)}T${pad(stamp.getUTCHours())}${pad(stamp.getUTCMinutes())}${pad(stamp.getUTCSeconds())}Z`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JIIT Toppers//Timetable//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:JIIT timetable',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Kolkata',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0530',
    'TZOFFSETTO:+0530',
    'TZNAME:IST',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];
  for (const slot of sortSlots(slots)) {
    const day = new Date(first.getTime() + (((slot.day - firstIso) + 7) % 7) * 86_400_000);
    const at = (time) => `${ymd(day)}T${time.replace(':', '')}00`;
    const kind = slot.kind === 'lecture' ? 'Lecture' : slot.kind === 'tutorial' ? 'Tutorial' : 'Lab';
    const description = [slot.code && `Code: ${slot.code}`, slot.teacher && `Teacher: ${slot.teacher}`].filter(Boolean).join('\n');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${slot.id}-${ymd(first)}@jiit-toppers`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;TZID=Asia/Kolkata:${at(slot.start)}`,
      `DTEND;TZID=Asia/Kolkata:${at(slot.end)}`,
      `RRULE:FREQ=WEEKLY;COUNT=${count}`,
      fold(`SUMMARY:${icsText(`${slot.subject} (${kind})`)}`),
    );
    if (slot.room) lines.push(fold(`LOCATION:${icsText(slot.room)}`));
    if (description) lines.push(fold(`DESCRIPTION:${icsText(description)}`));
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return { ok: true, ics: `${lines.join('\r\n')}\r\n` };
}
