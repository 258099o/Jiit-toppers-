import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeAcademics } from '../lib/academic-summary.mjs';

const subject = (id, credits, gradePoint, held = null, attended = null, target = 75) => ({ id, code: id.toUpperCase(), name: id, credits, gradePoint, held, attended, target });

test('summarizes terms in chronological order with SGPA and running CGPA', () => {
  const summary = summarizeAcademics([
    { id: 't2', label: 'Sem 2', academicYear: 2026, semesterNumber: 2, subjects: [subject('c', 4, 9), subject('d', 2, 6)] },
    { id: 't1', label: 'Sem 1', academicYear: 2025, semesterNumber: 1, subjects: [subject('a', 4, 8), subject('b', 4, 10)] },
  ]);
  assert.deepEqual(summary.terms.map(term => term.id), ['t1', 't2']);
  assert.equal(summary.terms[0].sgpa, 9);
  assert.equal(summary.terms[1].sgpa, 8);
  // (32 + 40 + 36 + 12) / 14 = 8.571...
  assert.equal(summary.cgpa, 8.57);
  assert.equal(summary.terms[1].cgpaAfter, 8.57);
  assert.equal(summary.gradedCredits, 14);
});

test('ungraded subjects do not count toward SGPA and mark the term incomplete', () => {
  const summary = summarizeAcademics([
    { id: 't1', label: 'Sem 1', academicYear: 2026, semesterNumber: 1, subjects: [subject('a', 4, 8), subject('b', 3, null)] },
  ]);
  assert.equal(summary.terms[0].sgpa, 8);
  assert.equal(summary.terms[0].complete, false);
  assert.equal(summary.terms[0].totalCredits, 7);
});

test('flags latest-term subjects below their attendance target', () => {
  const summary = summarizeAcademics([
    { id: 't1', label: 'Sem 1', academicYear: 2026, semesterNumber: 1, subjects: [subject('a', 4, null, 40, 28), subject('b', 4, null, 40, 36), subject('c', 4, null, 40, 50)] },
  ]);
  assert.deepEqual(summary.atRisk.map(item => item.id), ['a']);
  assert.equal(summary.terms[0].subjects[2].attendancePercent, null);
  assert.equal(summary.terms[0].attendancePercent, 80);
});

test('handles no data', () => {
  const summary = summarizeAcademics([]);
  assert.equal(summary.cgpa, null);
  assert.equal(summary.latestTerm, null);
  assert.deepEqual(summary.atRisk, []);
});
