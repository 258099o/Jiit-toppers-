import { isCollegeEmail } from '../auth/college-email.mjs';

/**
 * Profile auto-fill. Sign-in and the JIIT portal already know a student's
 * name, enrollment number and current semester, so the student should not
 * have to type them again. Every helper returns null/'' when unsure: a blank
 * field is better than a wrong one.
 */

const NAME_PART = /^[\p{L}][\p{L}.'’-]*$/u;

/** "KAUSTUBH  DUA" → "Kaustubh Dua". Returns '' for anything that doesn't look like a name. */
export function cleanPersonName(raw) {
  const words = String(raw ?? '').normalize('NFC').trim().split(/\s+/).filter(Boolean);
  if (!words.length || words.length > 6 || !words.every(word => NAME_PART.test(word))) return '';
  const shouted = words.join(' ') === words.join(' ').toUpperCase() || words.join(' ') === words.join(' ').toLowerCase();
  const name = (shouted ? words.map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()) : words).join(' ');
  return name.length >= 2 && name.length <= 80 ? name : '';
}

/** The portal's "stynumber" as a semester (1–10), or null. */
export function semesterFromPortal(value) {
  const text = String(value ?? '').trim();
  if (!/^\d{1,2}$/.test(text)) return null;
  const semester = Number(text);
  return semester >= 1 && semester <= 10 ? semester : null;
}

/**
 * JIIT student mailboxes are named after the enrollment number
 * (<enrollment>@mail.jiit.ac.in). Returns it for prefilling the portal form,
 * or null for staff-style or non-JIIT addresses.
 */
export function enrollmentFromEmail(email, domains) {
  if (!isCollegeEmail(email, domains)) return null;
  const local = String(email).trim().split('@')[0] ?? '';
  if (!/^[A-Za-z0-9]{6,20}$/.test(local)) return null;
  if ((local.match(/\d/g) ?? []).length < 5) return null;
  return local.toUpperCase();
}

const DEFAULT_SUBJECTS = [
  { name: '', credits: '4', grade: 'A' },
  { name: '', credits: '4', grade: 'A' },
  { name: '', credits: '3', grade: 'B+' },
];

/**
 * Puts portal results into the CGPA planner's saved state, only when the
 * planner has no semester results yet. Returns the JSON to store, or null to
 * leave the planner alone.
 */
export function plannerWithPortalResults(existingJson, grades, slots = 8) {
  const rows = (Array.isArray(grades) ? grades : [])
    .filter(row => Number.isInteger(row?.semester) && row.semester >= 1 && row.semester <= slots && typeof row.sgpa === 'number' && row.sgpa >= 0 && row.sgpa <= 10 && typeof row.credits === 'number' && row.credits > 0);
  if (!rows.length) return null;
  let plan = null;
  try { plan = existingJson ? JSON.parse(existingJson) : null; } catch { plan = null; }
  const valid = plan && typeof plan === 'object' && Array.isArray(plan.semesters) && Array.isArray(plan.subjects);
  if (valid && plan.semesters.some(row => String(row?.sgpa ?? '').trim() !== '')) return null;
  const base = valid ? plan : { subjects: DEFAULT_SUBJECTS, target: '8.5' };
  const semesters = Array.from({ length: slots }, (_, i) => {
    const hit = rows.find(row => row.semester === i + 1);
    return hit ? { sgpa: hit.sgpa.toFixed(2), credits: String(hit.credits) } : { sgpa: '', credits: '' };
  });
  return JSON.stringify({ ...base, semesters });
}
