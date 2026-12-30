import assert from 'node:assert/strict';
import test from 'node:test';
import { VAULT_KINDS, VAULT_KIND_LABEL, classifyFile, examIn } from '../lib/vault/classify.mjs';

const pick = (result, ...keys) => Object.fromEntries(keys.map(key => [key, result[key]]));

test('reads the whole campus, branch, semester, subject, type path', () => {
  const r = classifyFile(['Academic Vault', 'Sector 62', 'CSE', 'Semester 3', 'Data Structures', 'Notes'], 'Unit 1.pdf', 'application/pdf');
  assert.deepEqual(r, { campus: '62', branches: ['CSE'], semester: 3, subject: 'Data Structures', code: null, kind: 'NOTE', exam: null, year: null, complete: true });
});

test('separates a course code from the subject name', () => {
  assert.deepEqual(pick(classifyFile(['Sem 1', '15B11EC111 - Basic Electronics', 'Books'], 'Circuits.pdf'), 'code', 'subject', 'kind'), { code: '15B11EC111', subject: 'Basic Electronics', kind: 'BOOK' });
});

test('understands the common ways of writing a semester', () => {
  for (const [folder, semester] of [['Sem-4', 4], ['SEM IV', 4], ['4th Sem', 4], ['Semester_4', 4], ['sem viii', 8], ['Semester 1', 1]]) {
    assert.equal(classifyFile([folder, 'Physics'], 'a.pdf').semester, semester, folder);
  }
  assert.equal(classifyFile(['Seminar 4'], 'a.pdf').semester, null);
});

test('finds papers, their test and their year', () => {
  assert.deepEqual(pick(classifyFile(['Sem 2', 'Physics-2', 'PYQ'], 'T2 2023.pdf'), 'kind', 'exam', 'year', 'subject'), { kind: 'PYQ', exam: 'T2', year: 2023, subject: 'Physics-2' });
  assert.deepEqual(pick(classifyFile(['Sem 2', 'Physics-2'], 'End Sem 2022.pdf'), 'kind', 'exam', 'year'), { kind: 'PYQ', exam: 'END_SEM', year: 2022 });
  assert.equal(classifyFile(['Sem 2', 'Maths'], 'T1 notes.pdf').kind, 'NOTE');
});

test('a specific file name beats a general notes folder', () => {
  assert.equal(classifyFile(['Sem 1', 'Maths', 'Unit 2'], 'Tutorial 4.pdf').kind, 'TUTORIAL');
  assert.equal(classifyFile(['Sem 1', 'Maths', 'Assignments'], 'Lecture 4.pdf').kind, 'ASSIGNMENT');
  assert.equal(classifyFile(['Sem 1', 'Maths'], 'week.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation').kind, 'SLIDES');
});

test('reads several branches and does not mistake ordinary words for one', () => {
  assert.deepEqual(classifyFile(['CSE & IT', 'Sem 3', 'DBMS'], 'a.pdf').branches, ['CSE', 'IT']);
  assert.deepEqual(classifyFile(['CSE (Cyber Security)', 'Sem 3', 'DBMS'], 'a.pdf').branches, ['CSE-CS']);
  assert.deepEqual(classifyFile(['Sem 3', 'How it works'], 'a.pdf').branches, []);
  const r = classifyFile(['Sem 3', 'Information Technology Law'], 'a.pdf');
  assert.deepEqual(pick(r, 'branches', 'subject'), { branches: [], subject: 'Information Technology Law' });
});

test('skips unit, year and general folders when looking for the subject', () => {
  assert.equal(classifyFile(['Sem 5', 'Operating Systems', '2023', 'Unit 3'], 'x.pdf').subject, 'Operating Systems');
  assert.equal(classifyFile(['Sem 5', 'Study Material'], 'x.pdf').subject, null);
  assert.equal(classifyFile(['Sem 5', 'Physics Notes'], 'x.pdf').subject, 'Physics');
  assert.equal(classifyFile(['Sem 5', 'Electronics Lab'], 'exp.pdf').subject, 'Electronics Lab');
  assert.equal(classifyFile(['Sem 5', 'Electronics Lab'], 'exp.pdf').kind, 'LAB');
});

test('leaves out what it cannot tell and asks for a check', () => {
  const r = classifyFile(['Random'], 'scan0001.pdf');
  assert.deepEqual(pick(r, 'semester', 'kind', 'complete', 'campus'), { semester: null, kind: 'OTHER', complete: false, campus: null });
  assert.equal(classifyFile(['Sector 128'], 'Room 62.pdf').campus, '128');
  assert.equal(classifyFile([], 'Room 62.pdf').campus, null);
});

test('every type has a label', () => {
  assert.deepEqual(Object.keys(VAULT_KIND_LABEL).sort(), [...VAULT_KINDS].sort());
});

test('a paper’s own title names its exam', () => {
  assert.deepEqual(
    ['T1 2026 with solutions.pdf', 'DBMS_T2_2025.pdf', 'Test-3.pdf', 'EndSem 2024.pdf', 'Mid Term.pdf', 'DCD_PYQ_T-123_merged.pdf', 'Lab eval 1.pdf'].map(examIn),
    ['T1', 'T2', 'T3', 'END_SEM', 'MIDTERM', null, null],
  );
});
