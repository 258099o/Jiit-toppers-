import assert from 'node:assert/strict';
import test from 'node:test';
import { acronym, findSubjects, queryVault, recommend, subjectCards, subjectShelf, subjectSlug } from '../lib/vault/query.mjs';

let n = 0;
const item = over => {
  const subject = over.subject === undefined ? 'Data Structures and Algorithms' : over.subject;
  return { id: `i${++n}`, source: 'drive', title: `File ${n}`, kind: 'NOTE', subject, subjectSlug: subjectSlug(subject), code: null, semester: 3, campus: null, branches: [], year: null, exam: null, addedAt: n, size: null, mime: null, credit: null, href: '#', download: null, helpful: 0, ...over };
};
const items = [
  item({ id: 'dsa-notes', title: 'Unit 1' }),
  item({ id: 'dsa-t1-22', title: 'T1', kind: 'PYQ', exam: 'T1', year: 2022, branches: ['CSE'] }),
  item({ id: 'dsa-t1-23', title: 'T1', kind: 'PYQ', exam: 'T1', year: 2023, branches: ['ECE'], helpful: 4 }),
  item({ id: 'phy', title: 'Optics', subject: 'Physics-1', semester: 1, campus: '128', code: '15B11PH111' }),
  item({ id: 'unknown', title: 'scan', subject: null, semester: null }),
];
const ids = result => result.items.map(entry => entry.id);

test('searches by subject initials, code, type and year together', () => {
  assert.equal(acronym('Data Structures and Algorithms'), 'dsa');
  assert.deepEqual(ids(queryVault(items, { q: 'dsa t1 2023' })), ['dsa-t1-23']);
  assert.deepEqual(ids(queryVault(items, { q: '15b11ph111' })), ['phy']);
  assert.deepEqual(ids(queryVault(items, { q: 'dsa zebra' })), []);
});

test('a file for every branch or campus still shows under one', () => {
  assert.deepEqual(ids(queryVault(items, { semester: 3, branch: 'CSE', sort: 'name' })), ['dsa-t1-22', 'dsa-notes']);
  assert.ok(ids(queryVault(items, { campus: '62' })).includes('dsa-notes'));
  assert.ok(!ids(queryVault(items, { campus: '62' })).includes('phy'));
});

test('counts for a filter ignore that filter and respect the others', () => {
  const { facets } = queryVault(items, { kind: 'PYQ', semester: 3 });
  assert.deepEqual(facets.kind, { NOTE: 1, PYQ: 2 });
  assert.deepEqual(facets.semester, { 3: 2 });
  assert.deepEqual(facets.subjects.map(s => [s.slug, s.count]), [['data-structures-and-algorithms', 2]]);
});

test('sorts and pages, and clamps a page past the end', () => {
  assert.deepEqual(ids(queryVault(items, { sort: 'helpful' }))[0], 'dsa-t1-23');
  assert.deepEqual(ids(queryVault(items, { kind: 'PYQ', sort: 'year' })), ['dsa-t1-23', 'dsa-t1-22']);
  const last = queryVault(items, { pageSize: 2, page: 99 });
  assert.deepEqual([last.page, last.pages, last.items.length], [3, 3, 1]);
});

test('keeps a saved or recent list in the order it was given', () => {
  assert.deepEqual(ids(queryVault(items, { ids: ['phy', 'gone', 'dsa-notes'] })), ['phy', 'dsa-notes']);
});

test('does not change the list it is given', () => {
  const before = items.map(entry => entry.id);
  queryVault(items, { sort: 'name' });
  assert.deepEqual(items.map(entry => entry.id), before);
});

test('puts one subject on a shelf by type, newest papers first', () => {
  const shelf = subjectShelf(items, 'data-structures-and-algorithms');
  assert.deepEqual(shelf.groups.map(group => group.kind), ['NOTE', 'PYQ']);
  assert.deepEqual(shelf.groups[1].items.map(entry => entry.year), [2023, 2022]);
  assert.deepEqual(shelf.branches, ['CSE', 'ECE']);
  assert.equal(subjectShelf(items, 'nope'), null);
});

test('recommends unopened files for the student’s own semester and branch', () => {
  assert.deepEqual(recommend(items, { semester: 3, branch: 'CSE', opened: ['dsa-notes'] }).map(entry => entry.id), ['dsa-t1-22']);
  assert.deepEqual(recommend(items, { semester: null }), []);
});

test('subject cards count each type and know their semesters and branches', () => {
  const cards = subjectCards(items);
  const dsa = cards.find(card => card.slug === 'data-structures-and-algorithms');
  assert.deepEqual(dsa.kinds, { NOTE: 1, PYQ: 2 });
  assert.equal(dsa.total, 3);
  assert.deepEqual(dsa.semesters, [3]);
  assert.deepEqual(dsa.branches, [], 'one file is for every branch, so the subject is too');
  assert.equal(cards.some(card => !card.name), false);
});

test('a student upload without a branch does not widen the subject to every branch', () => {
  const [card] = subjectCards([item({ branches: ['CSE'] }), item({ source: 'student' })]);
  assert.deepEqual(card.branches, ['CSE']);
});

test('subjects are found by semester and branch, or by initials and code in any semester', () => {
  const cards = subjectCards([...items, item({ subject: 'Signals and Systems', semester: 4, branches: ['ECM'] })]);
  const names = options => findSubjects(cards, options).map(card => card.name);
  assert.deepEqual(names({ semester: 3, branch: 'CSE' }), ['Data Structures and Algorithms']);
  assert.deepEqual(names({ semester: 4, branch: 'CSE' }), []);
  assert.deepEqual(names({ semester: 1, q: 'dsa' }), ['Data Structures and Algorithms']);
  assert.deepEqual(names({ semester: 3, q: '15b11ph' }), ['Physics-1']);
  assert.deepEqual(names({ semester: 3, q: 'zebra' }), []);
});

test('a subject has a community tag that the tag rules accept', async () => {
  const { subjectTag } = await import('../lib/vault/query.mjs');
  const { tagList } = await import('../lib/validation/platform.mjs');
  assert.equal(subjectTag('data-structures'), 'data-structures');
  assert.equal(subjectTag('electrical-science-1-and-lab'), 'electrical-science-1-and');
  assert.equal(subjectTag('computer-organisation-and-architecture'), 'computer-organisation');
  for (const slug of ['data-structures', 'fundamentals-of-computers-and-programming-2', 'x'.repeat(40)]) assert.equal(tagList.safeParse([subjectTag(slug).slice(0, 24)]).success, true, slug);
});

test('a hand-typed exam subject finds its subject by name, code or initials only', async () => {
  const { isAboutSubject } = await import('../lib/vault/query.mjs');
  const os = { name: 'Operating Systems', code: '15B11CI412' };
  for (const label of ['operating systems', 'Operating  Systems', '15B11CI412', 'OS']) assert.equal(isAboutSubject(label, os), true, label);
  for (const label of ['', null, 'Systems', 'Operating Systems Lab']) assert.equal(isAboutSubject(label, os), false, String(label));
});

test('new files are recent, for the semester and branch, newest first', async () => {
  const { newFiles } = await import('../lib/vault/query.mjs');
  const now = Date.UTC(2026, 11, 28), day = 864e5;
  const file = (id, over) => ({ id, title: id, subject: 'DS', semester: 3, branches: [], addedAt: now - day, ...over });
  const list = [file('a'), file('b', { addedAt: now }), file('old', { addedAt: now - 40 * day }), file('curated', { addedAt: 0 }), file('sem4', { semester: 4 }), file('ece', { branches: ['ECE'] })];
  assert.deepEqual(newFiles(list, { semester: 3, branch: 'CSE', now }).map(item => item.id), ['b', 'a']);
});

test('papers can be narrowed to one exam, and each choice says how many there are', () => {
  const papers = [item({ kind: 'PYQ', exam: 'T1' }), item({ kind: 'PYQ', exam: 'T1' }), item({ kind: 'PYQ', exam: 'END_SEM' }), item({ kind: 'PYQ' })];
  const result = queryVault(papers, { kind: 'PYQ', exam: 'T1' });
  assert.equal(result.total, 2);
  assert.deepEqual(result.facets.exam, { T1: 2, END_SEM: 1 }, 'the other exams stay on offer');
});
