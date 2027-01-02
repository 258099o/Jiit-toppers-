import { buildRoomIndex, buildTeachers, cleanTeacher, normaliseRoom, serialiseIndex } from '../rooms/free-rooms.mjs';
import { cleanBatch, sharedSlots } from './batch.mjs';
import { EVEN_2027_BATCH_SLOTS, EVEN_2027_SOURCE_META } from './even-2027-data.mjs';
import { EVEN_2027_62_SEM4_BATCH_SLOTS, EVEN_2027_62_SEM4_SOURCE_META } from './even-2027-62-sem4-data.mjs';
import { EVEN_2027_62_SEM6_BATCH_SLOTS, EVEN_2027_62_SEM6_SOURCE_META } from './even-2027-62-sem6-data.mjs';
import { EVEN_2027_62_SEM8_BATCH_SLOTS, EVEN_2027_62_SEM8_SOURCE_META } from './even-2027-62-sem8-data.mjs';
import { EVEN_2027_128_BATCH_SLOTS, EVEN_2027_128_SOURCE_META } from './even-2027-128-data.mjs';
import { EVEN_2027_128_SEM4_BATCH_SLOTS, EVEN_2027_128_SEM4_SOURCE_META } from './even-2027-128-sem4-data.mjs';
import { EVEN_2027_128_SEM6_BATCH_SLOTS, EVEN_2027_128_SEM6_SOURCE_META } from './even-2027-128-sem6-data.mjs';
import { EVEN_2027_128_SEM8_BATCH_SLOTS, EVEN_2027_128_SEM8_SOURCE_META } from './even-2027-128-sem8-data.mjs';

export const EVEN_2027_SEMESTERS = Object.freeze([2, 4, 6, 8]);

const GROUP_DESCRIPTIONS = [
  { group: 'A', campus: '62', label: 'Batch A', description: 'ECE & Dual-ECE' },
  { group: 'B', campus: '62', label: 'Batch B', description: 'CSE, IT & Dual-CSE' },
  { group: 'C', campus: '62', label: 'Batch C', description: 'Biotechnology' },
  { group: 'D', campus: '62', label: 'Batch D', description: 'Robotics & AI' },
  { group: 'G', campus: '62', label: 'Batch G', description: 'Mathematics & Computing (MNC)' },
  { group: 'H', campus: '62', label: 'Batch H', description: 'B.Tech (H)' },
  { group: 'E', campus: '128', label: 'Batch E', description: 'ECE (Sector 128)' },
  { group: 'F', campus: '128', label: 'Batch F', description: 'CSE & IT (Sector 128)' },
  { group: 'H', campus: '128', label: 'Batch H', description: 'Other B.Tech (Sector 128)' },
];

const SLOTS_BY_CAMPUS_SEM = {
  '62': {
    2: EVEN_2027_BATCH_SLOTS,
    4: EVEN_2027_62_SEM4_BATCH_SLOTS,
    6: EVEN_2027_62_SEM6_BATCH_SLOTS,
    8: EVEN_2027_62_SEM8_BATCH_SLOTS,
  },
  '128': {
    2: EVEN_2027_128_BATCH_SLOTS,
    4: EVEN_2027_128_SEM4_BATCH_SLOTS,
    6: EVEN_2027_128_SEM6_BATCH_SLOTS,
    8: EVEN_2027_128_SEM8_BATCH_SLOTS,
  },
};

const META_BY_CAMPUS_SEM = {
  '62': {
    2: EVEN_2027_SOURCE_META,
    4: EVEN_2027_62_SEM4_SOURCE_META,
    6: EVEN_2027_62_SEM6_SOURCE_META,
    8: EVEN_2027_62_SEM8_SOURCE_META,
  },
  '128': {
    2: EVEN_2027_128_SOURCE_META,
    4: EVEN_2027_128_SEM4_SOURCE_META,
    6: EVEN_2027_128_SEM6_SOURCE_META,
    8: EVEN_2027_128_SEM8_SOURCE_META,
  },
};

// Backwards-compatible Sem 2 exports
export const EVEN_2027_META = Object.freeze({ ...EVEN_2027_SOURCE_META });
export const EVEN_2027_128_META = Object.freeze({ ...EVEN_2027_128_SOURCE_META });

export const EVEN_2027_BATCHES = Object.freeze(Object.keys(EVEN_2027_BATCH_SLOTS));
export const EVEN_2027_128_BATCHES = Object.freeze(Object.keys(EVEN_2027_128_BATCH_SLOTS));
export const EVEN_2027_ALL_BATCHES = Object.freeze([...EVEN_2027_BATCHES, ...EVEN_2027_128_BATCHES]);

function normaliseCampus(campus) {
  return String(campus) === '128' ? '128' : '62';
}

function normaliseSem(semester) {
  const n = Number(semester);
  return EVEN_2027_SEMESTERS.includes(n) ? n : 2;
}

function buildGroups(campus, semester) {
  const c = normaliseCampus(campus);
  const s = normaliseSem(semester);
  const batches = Object.keys(SLOTS_BY_CAMPUS_SEM[c][s] ?? {});
  return Object.freeze(
    GROUP_DESCRIPTIONS.filter(g => g.campus === c)
      .map(meta => ({
        ...meta,
        batches: batches.filter(b => b.startsWith(meta.group)),
      }))
      .filter(g => g.batches.length > 0),
  );
}

const groupCache = new Map();
export function officialBatchGroups(campus, semester = 2) {
  const key = `${normaliseCampus(campus)}:${normaliseSem(semester)}`;
  if (!groupCache.has(key)) groupCache.set(key, buildGroups(campus, semester));
  return groupCache.get(key);
}

export const EVEN_2027_BATCH_GROUPS = officialBatchGroups('62', 2);
export const EVEN_2027_128_BATCH_GROUPS = officialBatchGroups('128', 2);

export function officialBatches(campus, semester = 2) {
  const c = normaliseCampus(campus);
  const s = normaliseSem(semester);
  return Object.freeze(Object.keys(SLOTS_BY_CAMPUS_SEM[c][s] ?? {}));
}

export function officialSemesterMeta(campus, semester = 2) {
  const c = normaliseCampus(campus);
  const s = normaliseSem(semester);
  return META_BY_CAMPUS_SEM[c][s] ?? null;
}

export function campusOfBatch(batchInput, semester = 2) {
  const code = cleanBatch(batchInput);
  if (!code) return null;
  const s = normaliseSem(semester);
  if (SLOTS_BY_CAMPUS_SEM['62'][s]?.[code]) return '62';
  if (SLOTS_BY_CAMPUS_SEM['128'][s]?.[code]) return '128';
  // Fall back to searching any semester if not in requested semester
  for (const sem of EVEN_2027_SEMESTERS) {
    if (SLOTS_BY_CAMPUS_SEM['62'][sem]?.[code]) return '62';
    if (SLOTS_BY_CAMPUS_SEM['128'][sem]?.[code]) return '128';
  }
  return null;
}

/**
 * Returns normalised weekly timetable slots for an official B.Tech (Even 2027)
 * batch for Sector 62 or Sector 128 across Sem 2, 4, 6, or 8.
 */
export function officialBatchTimetable(batchInput, campus, semester = 2) {
  const code = cleanBatch(batchInput);
  if (!code) return null;
  const s = normaliseSem(semester);
  if (campus) {
    const c = normaliseCampus(campus);
    const raw = SLOTS_BY_CAMPUS_SEM[c][s]?.[code];
    return raw && raw.length ? sharedSlots(raw) : null;
  }
  const raw62 = SLOTS_BY_CAMPUS_SEM['62'][s]?.[code];
  if (raw62 && raw62.length) return sharedSlots(raw62);
  const raw128 = SLOTS_BY_CAMPUS_SEM['128'][s]?.[code];
  if (raw128 && raw128.length) return sharedSlots(raw128);
  return null;
}

/**
 * Returns summary metadata (campus, semester, group label, class count, subject names) for a batch.
 */
export function officialBatchSummary(batchInput, campus, semester = 2) {
  const code = cleanBatch(batchInput);
  if (!code) return null;
  const s = normaliseSem(semester);
  const resolvedCampus = campus ? normaliseCampus(campus) : campusOfBatch(code, s);
  if (!resolvedCampus) return null;
  const slots = SLOTS_BY_CAMPUS_SEM[resolvedCampus][s]?.[code];
  if (!slots || !slots.length) return null;
  const groupInfo = GROUP_DESCRIPTIONS.find(g => g.campus === resolvedCampus && code.startsWith(g.group)) ?? null;
  const subjects = [...new Set(slots.map(slot => slot.subject))];
  return {
    batch: code,
    campus: resolvedCampus,
    semester: s,
    group: groupInfo?.group ?? code[0],
    groupLabel: groupInfo?.description ?? `Batch ${code[0]}`,
    slotCount: slots.length,
    subjects,
  };
}

/**
 * Builds campus-wide room-use shares across ALL semesters (Sem 2, 4, 6, 8)
 * for Sector 62 or 128 without batch/subject identifiers.
 */
export function officialRoomShares(campus) {
  const bySem = SLOTS_BY_CAMPUS_SEM[String(campus)];
  if (!bySem) return [];
  const entries = [];
  const seen = new Set();
  for (const sem of EVEN_2027_SEMESTERS) {
    const source = bySem[sem];
    if (!source) continue;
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
  }
  return entries.length ? [entries] : [];
}

const roomCache = new Map();

/**
 * Returns serialised Free Rooms + Teachers index derived from all official Even 2027
 * B.Tech timetables (Sem 2, 4, 6, 8) for Sector 62 and Sector 128.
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
 * Searches official Even 2027 batches across Sem 2, 4, 6, 8 (optionally scoped by campus/semester)
 * by subject, code, room, teacher name, or batch code.
 */
export function searchEven2027Batches(query, limit = 24, campus, semester) {
  const q = String(query ?? '').trim().toLowerCase();
  if (q.length < 2) return [];
  const campuses = campus ? [normaliseCampus(campus)] : ['62', '128'];
  const semesters = semester ? [normaliseSem(semester)] : EVEN_2027_SEMESTERS;
  const grouped = new Map();
  for (const c of campuses) {
    for (const s of semesters) {
      const source = SLOTS_BY_CAMPUS_SEM[c]?.[s] ?? {};
      for (const [batch, slots] of Object.entries(source)) {
        for (const slot of slots) {
          const hay = `${slot.subject} ${slot.code} ${slot.room} ${slot.teacher} ${batch} sem${s}`.toLowerCase();
          if (!hay.includes(q)) continue;
          const key = `${c}|${s}|${slot.day}|${slot.start}|${slot.end}|${slot.code}|${slot.kind}|${slot.room}|${slot.teacher}`;
          const tag = semester ? batch : `${batch} (S${s})`;
          if (!grouped.has(key)) {
            grouped.set(key, { ...slot, batches: [tag] });
          } else {
            const entry = grouped.get(key);
            if (!entry.batches.includes(tag)) entry.batches.push(tag);
          }
        }
      }
    }
  }
  return [...grouped.values()]
    .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start) || a.subject.localeCompare(b.subject))
    .slice(0, limit);
}
