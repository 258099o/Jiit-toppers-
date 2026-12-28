/**
 * The Study Vault's semester-wise subject list and the drive links you curate
 * for each subject. Students' own uploads (moderated, credited to them) are
 * filed under these subjects automatically when the semester and subject
 * name match.
 *
 * HOW TO ADD A SUBJECT
 *   Add an object to STUDY_CATALOG:
 *   {
 *     semester: 1,                          // 1 to 8
 *     code: '15B11MA111',                   // the subject code from the JIIT scheme (unique)
 *     name: 'Mathematics-1',                // as printed in the scheme
 *     branches: ['CSE', 'IT', 'ECE'],       // optional branch codes from branches.mjs; leave out if common to all
 *     credits: 4,                           // optional
 *     links: [                              // optional: material you have checked
 *       { title: 'Unit 1 notes', url: 'https://drive.google.com/file/d/<id>/view', kind: 'NOTE', credit: 'Name of the person who made it' },
 *       { title: 'All PYQs (folder)', url: 'https://drive.google.com/drive/folders/<id>', kind: 'PYQ' },
 *     ],
 *   }
 *   Only https Google Drive / Docs links are accepted. `npm test` checks every
 *   entry (tests/study-catalog.test.mjs), so a typo fails before it ships.
 *
 * Leave the list empty rather than guessing: subject names and codes must come
 * from the official JIIT scheme of the batch.
 */

import { BRANCH_CODES } from './branches.mjs';
import { VAULT_SUBJECTS } from './vault-catalog-data.mjs';

/** @type {import('./catalog.d.mts').CatalogSubject[]} */
export const STUDY_CATALOG = VAULT_SUBJECTS;

export const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

export const LINK_KINDS = ['NOTE', 'PYQ', 'ASSIGNMENT', 'TUTORIAL', 'LAB', 'BOOK', 'CHEAT_SHEET', 'OTHER'];

export const KIND_LABEL = {
  NOTE: 'Notes',
  PYQ: 'Previous-year papers',
  ASSIGNMENT: 'Assignments',
  TUTORIAL: 'Tutorials',
  LAB: 'Lab files',
  BOOK: 'Books',
  CHEAT_SHEET: 'Cheat sheets',
  OTHER: 'Other',
};

/** The JIIT subject code, or null for the placeholder ids ("JT4ARTIFI35") given to subjects whose code is not known. */
export function publicCode(code) {
  return code && !/^JT\d/.test(code) ? code : null;
}

export function isDriveLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && ['drive.google.com', 'docs.google.com'].includes(url.hostname.toLowerCase()) && !url.username && !url.password && (!url.port || url.port === '443');
  } catch {
    return false;
  }
}

/** Lower-case, no punctuation or spacing: "Maths - 1" and "maths-1" match. */
export function subjectKey(name) {
  return String(name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/** Problems in a catalog, as readable sentences; empty when it is valid. */
export function catalogProblems(catalog = STUDY_CATALOG) {
  const problems = [];
  const codes = new Set();
  catalog.forEach((s, i) => {
    const at = `Entry ${i + 1}${s?.name ? ` (${s.name})` : ''}`;
    if (!SEMESTERS.includes(s?.semester)) problems.push(`${at}: semester must be 1 to 8.`);
    if (typeof s?.code !== 'string' || !/^[A-Za-z0-9-]{3,20}$/.test(s.code)) problems.push(`${at}: code must be 3 to 20 letters or digits.`);
    else if (codes.has(s.code.toUpperCase())) problems.push(`${at}: code ${s.code} is listed twice.`);
    else codes.add(s.code.toUpperCase());
    if (typeof s?.name !== 'string' || s.name.trim().length < 2 || s.name.length > 100) problems.push(`${at}: name must be 2 to 100 characters.`);
    if (s?.branches !== undefined && (!Array.isArray(s.branches) || s.branches.some(b => !BRANCH_CODES.includes(b)))) problems.push(`${at}: branches must be codes from lib/study/branches.mjs (${BRANCH_CODES.join(', ')}).`);
    if (s?.credits !== undefined && !(typeof s.credits === 'number' && s.credits > 0 && s.credits <= 12)) problems.push(`${at}: credits must be a number from 0.5 to 12.`);
    (s?.links ?? []).forEach((l, j) => {
      const where = `${at}, link ${j + 1}`;
      if (typeof l?.title !== 'string' || !l.title.trim() || l.title.length > 180) problems.push(`${where}: title is required (up to 180 characters).`);
      if (!isDriveLink(l?.url)) problems.push(`${where}: use an https Google Drive or Docs link.`);
      if (!LINK_KINDS.includes(l?.kind)) problems.push(`${where}: kind must be one of ${LINK_KINDS.join(', ')}.`);
      if (l?.credit !== undefined && (typeof l.credit !== 'string' || l.credit.length > 80)) problems.push(`${where}: credit must be a name up to 80 characters.`);
    });
  });
  return problems;
}

/**
 * Subjects of one semester: the catalog's, plus any subject students have
 * uploaded approved material for that the catalog does not list yet.
 * uploads: [{ semester, subjectName, ... }]
 * branch: a branch code to keep only that branch's catalog subjects (plus
 * common ones); student uploads are always kept, as they carry no branch.
 */
export function subjectsFor(semester, uploads = [], catalog = STUDY_CATALOG, branch = null) {
  const out = catalog
    .filter(s => s.semester === semester && (!branch || !s.branches?.length || s.branches.includes(branch)))
    .map(s => ({ key: subjectKey(s.name), code: s.code, name: s.name, branches: s.branches ?? [], credits: s.credits ?? null, links: s.links ?? [], uploads: [] }));
  const byKey = new Map(out.flatMap(s => [[s.key, s], [subjectKey(s.code), s]]));
  for (const u of uploads) {
    if (u.semester !== semester) continue;
    const key = subjectKey(u.subjectName);
    let subject = byKey.get(key);
    if (!subject) {
      subject = { key, code: null, name: u.subjectName.trim(), branches: [], credits: null, links: [], uploads: [] };
      out.push(subject);
      byKey.set(key, subject);
    }
    subject.uploads.push(u);
  }
  return out.sort((a, b) => (a.code ? 0 : 1) - (b.code ? 0 : 1) || a.name.localeCompare(b.name));
}
