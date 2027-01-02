import { JIIT_FACULTY_DIRECTORY } from './jiit-faculty-data.mjs';

const HONORIFIC_RE = /^(?:dr|prof|mr|ms|mrs|shri|smt|er)\.?\s+/i;

export function normaliseFacultyName(name) {
  let s = String(name ?? '').trim();
  while (HONORIFIC_RE.test(s)) s = s.replace(HONORIFIC_RE, '');
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function shortDesignation(designation) {
  const d = String(designation ?? '').toLowerCase();
  if (!d) return 'Faculty';
  if (d.includes('director')) return 'Director';
  if (d.includes('dean')) return 'Dean';
  if (d.includes('associate professor')) return 'Assoc. Prof';
  if (d.includes('assistant professor')) return 'Asst. Prof';
  if (d.includes('professor')) return 'Professor';
  if (d.includes('lecturer')) return 'Lecturer';
  if (d.includes('hod') || d.includes('head')) return 'HoD';
  return 'Faculty';
}

const byNormalised = new Map();
for (const entry of JIIT_FACULTY_DIRECTORY) {
  const key = normaliseFacultyName(entry.name);
  if (key && !byNormalised.has(key)) byNormalised.set(key, entry);
}

/**
 * Matches a timetable teacher name against the 405 official JIIT faculty profiles.
 */
export function findOfficialFaculty(name) {
  const key = normaliseFacultyName(name);
  if (!key) return null;
  if (byNormalised.has(key)) return byNormalised.get(key);
  const tokens = key.split(' ').filter(t => t.length >= 3);
  if (tokens.length >= 2) {
    for (const [k, entry] of byNormalised) {
      if (tokens.every(t => k.includes(t))) return entry;
    }
  }
  return null;
}

/**
 * Searches the official JIIT faculty directory directly (even for teachers whose
 * full name isn't matched by timetable initials yet).
 */
export function searchOfficialFaculty(query, limit = 16) {
  const q = String(query ?? '').trim().toLowerCase();
  if (q.length < 2) return [];
  const hits = [];
  for (const entry of JIIT_FACULTY_DIRECTORY) {
    const hay = `${entry.name} ${entry.designation} ${entry.email}`.toLowerCase();
    if (!hay.includes(q)) continue;
    hits.push(entry);
    if (hits.length >= limit) break;
  }
  return hits;
}

export function allOfficialFaculty() {
  return JIIT_FACULTY_DIRECTORY;
}
