/**
 * Timetables shared with a class batch. Pure functions, so the server and the
 * tests agree on what counts as a batch, a term and "the batch's timetable".
 */
import { MAX_SLOTS, normaliseSlot, sortSlots } from './timetable.mjs';

/** "b-7" and "B 7" are both batch B7. Returns null for anything that is not a letter or two and a number. */
export function cleanBatch(value) {
  const text = String(value ?? '').toUpperCase().replace(/[\s-]+/g, '');
  return /^[A-Z]{1,3}\d{1,3}$/.test(text) ? text : null;
}

/** Valid classes only, in order, without the ids that belong to one student's copy. */
export function sharedSlots(slots) {
  const seen = new Set();
  const out = [];
  for (const input of Array.isArray(slots) ? slots.slice(0, MAX_SLOTS) : []) {
    const result = normaliseSlot(input);
    if (!result.ok) continue;
    const { day, start, end, subject, kind, room, teacher, code } = result.slot;
    const key = JSON.stringify([day, start, end, subject.toLowerCase(), kind]);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ day, start, end, subject, kind, room, teacher, code });
  }
  return sortSlots(out);
}

/**
 * When the running term began: terms turn over in the middle of June and of
 * December. Older timetables belong to last year's batch and are not offered.
 */
export function termStart(now = new Date()) {
  const year = now.getUTCFullYear();
  const starts = [Date.UTC(year - 1, 11, 15), Date.UTC(year, 5, 15), Date.UTC(year, 11, 15)];
  return new Date(starts.filter(time => time <= now.getTime()).pop());
}

/**
 * The timetable most classmates share; the newest one if they differ. A single
 * wrong or joking copy therefore loses as soon as two others agree.
 * @param {{ slots: unknown, updatedAt: Date }[]} rows
 */
export function pickBatchTimetable(rows) {
  const groups = new Map();
  for (const row of rows) {
    const slots = sharedSlots(row.slots);
    if (!slots.length) continue;
    const key = JSON.stringify(slots.map(slot => [slot.day, slot.start, slot.end, slot.subject.toLowerCase(), slot.kind]));
    const time = new Date(row.updatedAt).getTime();
    const group = groups.get(key);
    if (!group) groups.set(key, { slots, students: 1, time });
    else {
      group.students += 1;
      if (time > group.time) { group.time = time; group.slots = slots; }
    }
  }
  const best = [...groups.values()].sort((a, b) => b.students - a.students || b.time - a.time)[0];
  return best ? { slots: best.slots, students: best.students, updatedAt: new Date(best.time).toISOString() } : null;
}
