/**
 * A timetable packed into a link (after "#", so it never reaches a server):
 * one student sets up the section's classes and shares the link; classmates
 * open it and import. See tests/timetable-share.test.mjs.
 */
import { MAX_SLOTS, normaliseSlot } from './timetable.mjs';

const KINDS = ['lecture', 'tutorial', 'lab'];
const toB64url = (text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64url = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
};

export function encodeTimetable(slots) {
  const rows = (slots ?? []).slice(0, MAX_SLOTS).map(s => [s.day, s.start, s.end, s.subject, s.code, KINDS.indexOf(s.kind), s.room, s.teacher]);
  return toB64url(JSON.stringify({ v: 1, s: rows }));
}

/** Returns valid slots (with fresh ids) or null if the link is damaged. */
export function decodeTimetable(packed, makeId) {
  try {
    if (typeof packed !== 'string' || packed.length > 20_000) return null;
    const data = JSON.parse(fromB64url(packed));
    if (data?.v !== 1 || !Array.isArray(data.s)) return null;
    const slots = [];
    for (const row of data.s.slice(0, MAX_SLOTS)) {
      if (!Array.isArray(row)) continue;
      const [day, start, end, subject, code, kind, room, teacher] = row;
      const result = normaliseSlot({ id: makeId(), day, start, end, subject, code, kind: KINDS[kind] ?? 'lecture', room, teacher });
      if (result.ok) slots.push(result.slot);
    }
    return slots.length ? slots : null;
  } catch {
    return null;
  }
}
