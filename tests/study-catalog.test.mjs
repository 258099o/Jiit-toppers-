import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogProblems, STUDY_CATALOG, subjectKey, subjectsFor, publicCode } from '../lib/study/catalog.mjs';

test('the study catalog is valid (semesters, codes, drive links)', () => {
  assert.deepEqual(catalogProblems(STUDY_CATALOG), []);
});

test('catalog checks catch typical mistakes', () => {
  const problems = catalogProblems([
    { semester: 9, code: 'A1', name: 'X', links: [{ title: '', url: 'http://example.com', kind: 'MEME' }] },
    { semester: 1, code: 'MA111', name: 'Maths' },
    { semester: 1, code: 'ma111', name: 'Maths again' },
  ]);
  assert.ok(problems.some(p => /semester must be 1 to 8/.test(p)));
  assert.ok(problems.some(p => /code must be/.test(p)));
  assert.ok(problems.some(p => /Google Drive/.test(p)));
  assert.ok(problems.some(p => /kind must be/.test(p)));
  assert.ok(problems.some(p => /listed twice/.test(p)));
});

test('uploads are filed under catalog subjects by name or code', () => {
  const catalog = [{ semester: 1, code: 'MA111', name: 'Mathematics-1', links: [{ title: 'Notes', url: 'https://drive.google.com/file/d/abcdefghijk/view', kind: 'NOTE' }] }];
  const uploads = [
    { semester: 1, subjectName: 'mathematics 1', id: 'a' },
    { semester: 1, subjectName: 'MA111', id: 'b' },
    { semester: 1, subjectName: 'Physics Lab', id: 'c' },
    { semester: 2, subjectName: 'Mathematics-1', id: 'd' },
  ];
  const subjects = subjectsFor(1, uploads, catalog);
  assert.equal(subjects.length, 2);
  assert.equal(subjects[0].code, 'MA111');
  assert.deepEqual(subjects[0].uploads.map(u => u.id), ['a', 'b']);
  assert.equal(subjects[1].name, 'Physics Lab');
  assert.equal(subjectKey('Maths - 1'), subjectKey('maths-1'));
});

test('a branch keeps its own and common subjects', () => {
  const catalog = [
    { semester: 3, code: 'CS301', name: 'Data Structures', branches: ['CSE', 'IT'] },
    { semester: 3, code: 'EC301', name: 'Signals', branches: ['ECE'] },
    { semester: 3, code: 'HS301', name: 'Economics' },
  ];
  assert.deepEqual(subjectsFor(3, [], catalog, 'CSE').map(s => s.code), ['CS301', 'HS301']);
  assert.equal(subjectsFor(3, [], catalog).length, 3);
  assert.ok(catalogProblems([{ semester: 1, code: 'X101', name: 'X', branches: ['Computer'] }]).some(p => /branch/.test(p)));
});

test('placeholder subject ids are never shown as JIIT codes', () => {
  assert.equal(publicCode('JT4ARTIFI35'), null);
  assert.equal(publicCode('15B11CI411'), '15B11CI411');
  assert.equal(publicCode(null), null);
});
