/**
 * The free-room finder and Find a teacher.
 *
 * Both come only from timetables that students chose to share, reduced to
 * room, weekday, time and the teacher's name (no subject, and never the
 * student). A room that no shared timetable mentions is unknown, never "free".
 */

export const CAMPUSES = /** @type {const} */ (['62', '128']);
export const MAX_SHARED_SLOTS = 80;
/** College hours the finder looks at; outside them every room is "closed". */
export const DAY_START = 8 * 60;
export const DAY_END = 18 * 60;

const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const NOT_A_ROOM = /^(?:-+|NA|N\/A|TBA|TBD|ONLINE|NONE|NIL|\?+)$/;

export function toMinutes(value) {
  const m = TIME.exec(String(value ?? '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** "cr 4", "Cr-4 " and "CR - 4" are the same room: "CR-4". Null when it is not a room. */
export function normaliseRoom(value) {
  const room = String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s*[-–]\s*/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (!room || room.length > 24 || NOT_A_ROOM.test(room) || !/[A-Z0-9]/.test(room)) return null;
  return room;
}

/** "Dr. A. K. Sharma" and "A K Sharma" are the same teacher. Null when there is no name. */
export function teacherKey(value) {
  const key = String(value ?? '')
    .toLowerCase()
    .replace(/\b(dr|prof|professor|mr|mrs|ms|miss|sir|maam|ma'am)\b\.?/g, ' ')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return key.length >= 2 ? key : null;
}

/** A teacher's name as typed, tidied; null when it is not a name. */
export function cleanTeacher(value) {
  const name = String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
  return teacherKey(name) && !NOT_A_ROOM.test(name.toUpperCase()) ? name : null;
}

/**
 * What a student shares from their timetable: room, ISO weekday, times and
 * the teacher's name, nothing else. A slot listing two rooms ("CR-4 / LT-1") counts for both.
 */
export function roomsFromTimetable(slots) {
  const out = [];
  const seen = new Set();
  for (const slot of Array.isArray(slots) ? slots : []) {
    const day = Number(slot?.day);
    const start = toMinutes(slot?.start);
    const end = toMinutes(slot?.end);
    if (!Number.isInteger(day) || day < 1 || day > 7 || start === null || end === null || end <= start) continue;
    for (const part of String(slot?.room ?? '').split(/[\/,;&]|\band\b/i)) {
      const room = normaliseRoom(part);
      if (!room) continue;
      const key = `${room}|${day}|${start}|${end}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const teacher = cleanTeacher(slot?.teacher);
      out.push({ room, day, start: slot.start.trim().padStart(5, '0'), end: slot.end.trim().padStart(5, '0'), ...(teacher ? { teacher } : {}) });
      if (out.length >= MAX_SHARED_SLOTS) return out;
    }
  }
  return out;
}

/**
 * Many students' shares become one index: room -> weekday -> busy intervals,
 * each with how many timetables reported it. Overlapping reports of the same
 * class merge into one interval.
 */
export function buildRoomIndex(shares) {
  const index = new Map();
  for (const share of shares) {
    for (const slot of Array.isArray(share) ? share : []) {
      const room = normaliseRoom(slot?.room);
      const start = toMinutes(slot?.start);
      const end = toMinutes(slot?.end);
      const day = Number(slot?.day);
      if (!room || start === null || end === null || end <= start || !(day >= 1 && day <= 7)) continue;
      if (!index.has(room)) index.set(room, new Map());
      const days = index.get(room);
      if (!days.has(day)) days.set(day, []);
      days.get(day).push({ start, end, reports: 1 });
    }
  }
  for (const days of index.values()) {
    for (const [day, list] of days) {
      list.sort((a, b) => a.start - b.start || a.end - b.end);
      const merged = [];
      for (const item of list) {
        const last = merged[merged.length - 1];
        if (last && item.start < last.end) {
          last.end = Math.max(last.end, item.end);
          last.reports += item.reports;
        } else merged.push({ ...item });
      }
      days.set(day, merged);
    }
  }
  return index;
}

/** The index as plain JSON (for the API), rooms sorted naturally. */
export function serialiseIndex(index) {
  const collator = new Intl.Collator('en', { numeric: true });
  return [...index.keys()].sort(collator.compare).map(room => ({
    room,
    busy: [...index.get(room)].flatMap(([day, list]) => list.map(b => ({ day, start: b.start, end: b.end, reports: b.reports }))),
  }));
}

/**
 * Every known room at a weekday and minute.
 * free: no shared class now, and stays free until `freeUntil` (minutes; DAY_END when nothing else is on).
 * busy: a shared class until `busyUntil`.
 * Free rooms come first, longest free stretch first.
 */
export function roomsAt(rooms, day, minute) {
  const collator = new Intl.Collator('en', { numeric: true });
  const out = [];
  for (const { room, busy } of rooms) {
    const today = busy.filter(b => b.day === day).sort((a, b) => a.start - b.start);
    const now = today.find(b => b.start <= minute && minute < b.end);
    if (now) {
      out.push({ room, free: false, busyUntil: now.end, reports: now.reports });
      continue;
    }
    const next = today.find(b => b.start > minute);
    out.push({ room, free: true, freeUntil: next ? next.start : DAY_END });
  }
  return out.sort((a, b) =>
    a.free !== b.free ? (a.free ? -1 : 1)
      : a.free ? b.freeUntil - a.freeUntil || collator.compare(a.room, b.room)
        : a.busyUntil - b.busyUntil || collator.compare(a.room, b.room));
}

/** Free rooms that stay free for at least `minutes` from `minute`. */
export function freeFor(rooms, day, minute, minutes) {
  return roomsAt(rooms, day, minute).filter(r => r.free && r.freeUntil - minute >= minutes);
}

/** The block a room name belongs to, for grouping: "CR-4" -> "CR", "G-12" -> "G", "LT1" -> "LT". */
export function blockOf(room) {
  const m = /^([A-Z]+)/.exec(room);
  return m ? m[1] : room.replace(/[^A-Z0-9].*$/, '') || room;
}

/**
 * Teachers from the shared timetables: one entry per teacher (names that
 * differ only in titles and dots merge), with where they teach and when.
 */
export function buildTeachers(shares) {
  const byKey = new Map();
  for (const share of shares) {
    for (const slot of Array.isArray(share) ? share : []) {
      const name = cleanTeacher(slot?.teacher);
      const room = normaliseRoom(slot?.room);
      const start = toMinutes(slot?.start);
      const end = toMinutes(slot?.end);
      const day = Number(slot?.day);
      if (!name || !room || start === null || end === null || end <= start || !(day >= 1 && day <= 7)) continue;
      const key = teacherKey(name);
      if (!byKey.has(key)) byKey.set(key, { names: new Map(), slots: new Map() });
      const entry = byKey.get(key);
      entry.names.set(name, (entry.names.get(name) ?? 0) + 1);
      const id = `${day}|${start}|${end}|${room}`;
      if (!entry.slots.has(id)) entry.slots.set(id, { day, start, end, room });
    }
  }
  const collator = new Intl.Collator('en');
  return [...byKey.values()]
    .map(entry => ({
      // The spelling most timetables use.
      name: [...entry.names].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0],
      slots: [...entry.slots.values()].sort((a, b) => a.day - b.day || a.start - b.start),
    }))
    .sort((a, b) => collator.compare(a.name, b.name));
}

/** Where a teacher is at a weekday and minute: teaching now, next today, or nothing more today. */
export function teacherAt(teacher, day, minute) {
  const today = teacher.slots.filter(s => s.day === day);
  const now = today.find(s => s.start <= minute && minute < s.end) ?? null;
  const next = today.find(s => s.start >= (now ? now.end : minute + 1) && s !== now) ?? null;
  return { now, next, today };
}

/** Teachers whose name matches what was typed, best match first. */
export function searchTeachers(teachers, query) {
  const q = teacherKey(query);
  if (!q) return [];
  const words = q.split(' ');
  return teachers
    .map(t => ({ t, key: teacherKey(t.name) ?? '' }))
    .filter(({ key }) => words.every(w => key.split(' ').some(part => part.startsWith(w))))
    .sort((a, b) => Number(b.key.startsWith(q)) - Number(a.key.startsWith(q)))
    .map(({ t }) => t);
}

/**
 * The student's own free periods on a day: gaps of at least `minMinutes`
 * between their classes, inside class hours. Each says the class before and
 * after, so a room can be picked near them.
 */
export function freePeriods(slots, day, minMinutes = 40) {
  const mine = (slots ?? []).filter(s => Number(s.day) === day)
    .map(s => ({ start: toMinutes(s.start), end: toMinutes(s.end), room: normaliseRoom(s.room), subject: String(s.subject ?? '') }))
    .filter(s => s.start !== null && s.end !== null && s.end > s.start)
    .sort((a, b) => a.start - b.start);
  const out = [];
  for (let i = 0; i + 1 < mine.length; i += 1) {
    const before = mine[i];
    const end = Math.max(...mine.slice(0, i + 1).map(s => s.end));
    const after = mine[i + 1];
    const start = Math.max(end, DAY_START);
    const finish = Math.min(after.start, DAY_END);
    if (finish - start >= minMinutes) out.push({ start, end: finish, before: before.subject, after: after.subject, near: after.room ?? before.room ?? null });
  }
  return out;
}

/**
 * Rooms free for a whole free period, nearest first: the same block as the
 * next class (so you are already there), then the rest, quietest first.
 */
export function roomsForPeriod(rooms, day, period, limit = 4) {
  const block = period.near ? blockOf(period.near) : null;
  return freeFor(rooms, day, period.start, period.end - period.start)
    .map(r => ({ ...r, sameBlock: block !== null && blockOf(r.room) === block }))
    .sort((a, b) => Number(b.sameBlock) - Number(a.sameBlock))
    .slice(0, limit);
}

/**
 * A cabin as a student typed it ("FF-12, ABB" or "Faculty block, 2nd floor"),
 * tidied; null when it is empty, too long, or looks like a link, an email or
 * a phone number rather than a place.
 */
export function cleanCabin(value) {
  const cabin = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (cabin.length < 2 || cabin.length > 60) return null;
  if (/https?:|www\.|@|\d{6,}/i.test(cabin)) return null;
  if (!/^[\p{L}\p{N} ,.\-/#()&']+$/u.test(cabin)) return null;
  if (!/[\p{L}\p{N}]/u.test(cabin)) return null;
  return cabin;
}
