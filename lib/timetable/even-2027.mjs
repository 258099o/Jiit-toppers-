import { buildRoomIndex, buildTeachers, cleanTeacher, normaliseRoom, serialiseIndex } from '../rooms/free-rooms.mjs';
import { cleanBatch, sharedSlots } from './batch.mjs';
import { EVEN_2027_BATCH_SLOTS, EVEN_2027_SOURCE_META } from './even-2027-data.mjs';
import { EVEN_2027_128_BATCH_SLOTS, EVEN_2027_128_SOURCE_META } from './even-2027-128-data.mjs';

const GROUP_DESCRIPTIONS = [
  { group: 'A', campus: '62', label: 'Batch A', description: 'ECE & Dual-ECE' },
  { group: 'B', campus: '62', label: 'Batch B', description: 'CSE, IT & Dual-CSE' },
  { group: 'C', campus: '62', label: 'Batch C', description: 'Biotechnology' },
  { group: 'D', campus: '62', label: 'Batch D', description: 'Robotics & AI' },
  { group: 'G', campus: '62', label: 'Batch G', description: 'Mathematics & Computing (MNC)' },
  { group: 'H', campus: '62', label: 'Batch H', description: 'B.Tech (H)' },
  { group: 'E', campus: '128', label: 'Batch E', description: 'ECE (Sector 128)' },
  { group: 'F', campus: '128', label: 'Batch F', description: 'CSE & IT (Sector 128)' },
];

const SLOTS_BY_CAMPUS = {
  '62': EVEN_2027_BATCH_SLOTS,
  '128': EVEN_2027_128_BATCH_SLOTS,
};

const ALL_SLOTS = {
  ...EVEN_2027_BATCH_SLOTS,
  ...EVEN_2027_128_BATCH_SLOTS,
};

export const EVEN_2027_META = Object.freeze({ ...EVEN_2027_SOURCE_META });
export const EVEN_2027_128_META = Object.freeze({ ...EVEN_2027_128_SOURCE_META });

export const EVEN_2027_BATCHES = Object.freeze(Object.keys(EVEN_2027_BATCH_SLOTS));
export const EVEN_2027_128_BATCHES = Object.freeze(Object.keys(EVEN_2027_128_BATCH_SLOTS));
export const EVEN_2027_ALL_BATCHES = Object.freeze([...EVEN_2027_BATCHES, ...EVEN_2027_128_BATCHES]);

export const EVEN_2027_BATCH_GROUPS = Object.freeze(
  GROUP_DESCRIPTIONS.filter(g => g.campus === '62').map(meta => ({
    ...meta,
    batches: EVEN_2027_BATCHES.filter(b => b.startsWith(meta.group)),
  })).filter(g => g.batches.length > 0),
);

export const EVEN_2027_128_BATCH_GROUPS = Object.freeze(
  GROUP_DESCRIPTIONS.filter(g => g.campus === '128').map(meta => ({
    ...meta,
    batches: EVEN_2027_128_BATCHES.filter(b => b.startsWith(meta.group)),
  })).filter(g => g.batches.length > 0),
);

export function officialBatchGroups(campus) {
  return String(campus) === '128' ? EVEN_2027_128_BATCH_GROUPS : EVEN_2027_BATCH_GROUPS;
}

export function officialBatches(campus) {
  return String(campus) === '128' ? EVEN_2027_128_BATCHES : EVEN_2027_BATCHES;
}

export function campusOfBatch(batchInput) {
  const code = cleanBatch(batchInput);
  if (!code) return null;
  if (EVEN_2027_BATCH_SLOTS[code]) return '62';
  if (EVEN_2027_128_BATCH_SLOTS[code]) return '128';
  return null;
}

/**
 * Returns normalised weekly timetable slots for an official B.Tech II Sem (Even 2027)
 * batch from either Sector 62 or Sector 128, or null if not found.
 */
export function officialBatchTimetable(batchInput, campus) {
  const code = cleanBatch(batchInput);
  if (!code) return null;
  const source = campus ? (SLOTS_BY_CAMPUS[String(campus)] ?? {}) : ALL_SLOTS;
  const raw = source[code];
  if (!raw || !raw.length) return null;
  return sharedSlots(raw);
}

/**
 * Returns summary metadata (campus, group label, class count, subject names) for a batch.
 */
export function officialBatchSummary(batchInput, campus) {
  const code = cleanBatch(batchInput);
  if (!code) return null;
  const source = campus ? (SLOTS_BY_CAMPUS[String(campus)] ?? {}) : ALL_SLOTS;
  const slots = source[code];
  if (!slots || !slots.length) return null;
  const groupInfo = GROUP_DESCRIPTIONS.find(g => code.startsWith(g.group)) ?? null;
  const subjects = [...new Set(slots.map(s => s.subject))];
  return {
    batch: code,
    campus: groupInfo?.campus ?? (campus ? String(campus) : '62'),
    group: groupInfo?.group ?? code[0],
    groupLabel: groupInfo?.description ?? `Batch ${code[0]}`,
    slotCount: slots.length,
    subjects,
  };
}

/**
 * Builds room-use shares (without batch/subject identifiers) for Sector 62 or 128.
 */
export function officialRoomShares(campus) {
  const source = SLOTS_BY_CAMPUS[String(campus)];
  if (!source) return [];
  const entries = [];
  const seen = new Set();
  for (const slots of Object.values(source)) {
    for (const slot of slots) {
      const room = normaliseRoom(slot.room);
      if (!room) continue;
      const teacherParts = String(slot.teacher ?? '')
        .split(',')
        .map(t => cleanTeacher(t))
        .filter(Boolean);
      const targets = teacherParts.length ? teacherParts : [undefined];
      for (const teacher of targets) {
        const key = `${room}|${slot.day}|${slot.start}|${slot.end}|${teacher ?? ''}`;
        if (seen.has(key)) continue;
        seen.add(key);
        entries.push({
          room,
          day: slot.day,
          start: slot.start,
          end: slot.end,
          ...(teacher ? { teacher } : {}),
        });
      }
    }
  }
  return entries.length ? [entries] : [];
}

const roomCache = new Map();

/**
 * Returns serialised Free Rooms + Teachers index derived from the official Even 2027
 * timetables for Sector 62 and Sector 128.
 */
export function officialCampusRooms(campus) {
  const key = String(campus);
  if (roomCache.has(key)) return roomCache.get(key);
  const shares = officialRoomShares(key);
  const result = {
    rooms: serialiseIndex(buildRoomIndex(shares)),
    teachers: buildTeachers(shares),
    contributors: shares.length,
  };
  roomCache.set(key, result);
  return result;
}

/**
 * Searches all official Even 2027 batches (Sector 62 + Sector 128) by subject,
 * code, room, teacher name, or batch code.
 */
export function searchEven2027Batches(query, limit = 24, campus) {
  const q = String(query ?? '').trim().toLowerCase();
  if (q.length < 2) return [];
  const source = campus ? (SLOTS_BY_CAMPUS[String(campus)] ?? {}) : ALL_SLOTS;
  const grouped = new Map();
  for (const [batch, slots] of Object.entries(source)) {
    for (const slot of slots) {
      const hay = `${slot.subject} ${slot.code} ${slot.room} ${slot.teacher} ${batch}`.toLowerCase();
      if (!hay.includes(q)) continue;
      const key = `${slot.day}|${slot.start}|${slot.end}|${slot.code}|${slot.kind}|${slot.room}|${slot.teacher}`;
      if (!grouped.has(key)) {
        grouped.set(key, { ...slot, batches: [batch] });
      } else {
        const entry = grouped.get(key);
        if (!entry.batches.includes(batch)) entry.batches.push(batch);
      }
    }
  }
  return [...grouped.values()]
    .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start) || a.subject.localeCompare(b.subject))
    .slice(0, limit);
}
