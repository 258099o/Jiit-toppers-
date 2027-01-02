import { buildRoomIndex, buildTeachers, cleanTeacher, normaliseRoom, serialiseIndex } from '../rooms/free-rooms.mjs';
import { cleanBatch, sharedSlots } from './batch.mjs';
import { sortSlots } from './timetable.mjs';

/** Search the master pages, respecting campus/programme/semester identity. */
export function searchMasterSchedules(schedules, query, limit = 16) {
  const q = String(query ?? '').trim().toLowerCase().slice(0, 120);
  if (q.length < 2) return [];
  const grouped = new Map();
  for (const entry of Object.values(schedules)) {
    const label = `Sector ${entry.campus} · ${entry.programme} · Sem ${entry.semester ?? '—'} · ${entry.batch}`;
    for (const slot of entry.slots) {
      if (!`${slot.subject} ${slot.code} ${slot.room} ${slot.teacher} ${label}`.toLowerCase().includes(q)) continue;
      const key = JSON.stringify([entry.campus, slot.day, slot.start, slot.end, slot.code, slot.subject, slot.kind, slot.room, slot.teacher, slot.optional]);
      if (!grouped.has(key)) grouped.set(key, { ...slot, batches: [label] });
      else if (!grouped.get(key).batches.includes(label)) grouped.get(key).batches.push(label);
    }
  }
  return sortSlots([...grouped.values()]).slice(0, limit);
}

/** Without a programme in the profile, never guess between matching batches. */
export function masterBatchFallback(schedules, campus, semester, batch) {
  const code = cleanBatch(batch);
  if (!code) return null;
  const matches = Object.values(schedules).filter(e => e.campus === campus && e.semester === semester && cleanBatch(e.batch) === code);
  if (matches.length !== 1) return null;
  const slots = sharedSlots(matches[0].slots.filter(s => !s.optional));
  return slots.length ? slots : null;
}

/** Optional offerings also occupy possible rooms; never assume those rooms free. */
export function masterRoomShares(schedules, campus) {
  const entries = new Map();
  for (const page of Object.values(schedules)) {
    if (page.campus !== campus) continue;
    for (const slot of page.slots) {
      for (const part of String(slot.room ?? '').split(/[\/,;&]|\band\b/i)) {
        if (/^(?:(?:room )?not (?:listed|specified|given|clear)|unknown|—)$/i.test(part.trim())) continue;
        const room = normaliseRoom(part);
        if (!room) continue;
        const teachers = String(slot.teacher ?? '').split(',').filter(t => !/^(?:(?:faculty )?not (?:listed|specified|given)|unknown|\(not specified\))$/i.test(t.trim())).map(cleanTeacher).filter(Boolean);
        for (const teacher of teachers.length ? teachers : [undefined]) {
          const key = JSON.stringify([room, slot.day, slot.start, slot.end, teacher]);
          entries.set(key, { room, day: slot.day, start: slot.start, end: slot.end, ...(teacher ? { teacher } : {}) });
        }
      }
    }
  }
  return entries.size ? [[...entries.values()]] : [];
}
export function masterCampusRooms(schedules, campus) {
  const shares = masterRoomShares(schedules, campus);
  return { rooms: serialiseIndex(buildRoomIndex(shares)), teachers: buildTeachers(shares), contributors: shares.length };
}
