import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanPersonName, enrollmentFromEmail, plannerWithPortalResults, semesterFromPortal } from '../lib/profile/autofill.mjs';

test('portal names become readable display names', () => {
  assert.equal(cleanPersonName('KAUSTUBH  DUA'), 'Kaustubh Dua');
  assert.equal(cleanPersonName('ananya sharma'), 'Ananya Sharma');
  assert.equal(cleanPersonName('Riya D’Souza'), 'Riya D’Souza');
  assert.equal(cleanPersonName('McKenzie Rao'), 'McKenzie Rao');
});

test('anything that is not a name is rejected', () => {
  assert.equal(cleanPersonName(''), '');
  assert.equal(cleanPersonName('9921103123'), '');
  assert.equal(cleanPersonName('<script>'), '');
  assert.equal(cleanPersonName('a b c d e f g'), '');
});

test('semester comes only from a plain 1-10 number', () => {
  assert.equal(semesterFromPortal('3'), 3);
  assert.equal(semesterFromPortal(5), 5);
  assert.equal(semesterFromPortal('0'), null);
  assert.equal(semesterFromPortal('11'), null);
  assert.equal(semesterFromPortal('3A'), null);
  assert.equal(semesterFromPortal(''), null);
});

test('enrollment number is read from a JIIT student mailbox only', () => {
  assert.equal(enrollmentFromEmail('9925012100@mail.jiit.ac.in'), '9925012100');
  assert.equal(enrollmentFromEmail('21103123@mail.jiit.ac.in'), '21103123');
  assert.equal(enrollmentFromEmail('9925012100@gmail.com'), null);
  assert.equal(enrollmentFromEmail('registrar@jiit.ac.in'), null);
  assert.equal(enrollmentFromEmail('a.b@mail.jiit.ac.in'), null);
});

test('portal results fill an empty CGPA planner', () => {
  const json = plannerWithPortalResults(null, [{ semester: 1, sgpa: 8.4, credits: 24, cgpa: 8.4 }, { semester: 2, sgpa: 7.95, credits: 23 }]);
  const plan = JSON.parse(json);
  assert.deepEqual(plan.semesters.slice(0, 3), [{ sgpa: '8.40', credits: '24' }, { sgpa: '7.95', credits: '23' }, { sgpa: '', credits: '' }]);
  assert.equal(plan.semesters.length, 8);
  assert.equal(plan.target, '8.5');
});

test('a planner the student already filled is left alone', () => {
  const mine = JSON.stringify({ semesters: [{ sgpa: '9', credits: '20' }], subjects: [], target: '9' });
  assert.equal(plannerWithPortalResults(mine, [{ semester: 1, sgpa: 8, credits: 24 }]), null);
  const blank = JSON.stringify({ semesters: [{ sgpa: '', credits: '' }], subjects: [{ name: 'DSA', credits: '4', grade: 'A' }], target: '9' });
  const merged = JSON.parse(plannerWithPortalResults(blank, [{ semester: 1, sgpa: 8, credits: 24 }]));
  assert.equal(merged.target, '9');
  assert.equal(merged.subjects[0].name, 'DSA');
  assert.equal(merged.semesters[0].sgpa, '8.00');
});

test('results with missing numbers are ignored', () => {
  assert.equal(plannerWithPortalResults(null, [{ semester: 1, sgpa: null, credits: 24 }]), null);
  assert.equal(plannerWithPortalResults(null, []), null);
});
