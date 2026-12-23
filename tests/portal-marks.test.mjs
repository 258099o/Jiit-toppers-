import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeExamMarks, normalizeMarksSemesters } from '../lib/portal/protocol.mjs';

test('normalizeMarksSemesters keeps semesters with an id', () => {
  const list = normalizeMarksSemesters({ semestercode: [{ registrationid: 'R1', registrationcode: '2026ODDSEM' }, { registrationcode: 'x' }] });
  assert.deepEqual(list, [{ id: 'R1', code: '2026ODDSEM' }]);
});

test('normalizeExamMarks reads subject, exam, obtained and full marks', () => {
  const { rows } = normalizeExamMarks({ viewmarksbystudent: [
    { subjectdesc: 'Data Structures(15B11CI311)', exameventdesc: 'T1', obtainedmarks: '14.5', fullmarks: '20' },
    { subjectcode: '15B11MA301', subjectdesc: 'Probability', exameventcode: 'T2', marksobtained: 18, maxmarks: 25 },
  ] });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].exam, 'T1');
  assert.equal(rows[0].obtained, 14.5);
  assert.equal(rows[0].full, 20);
  assert.equal(rows[1].code, '15B11MA301');
  assert.equal(rows[1].obtained, 18);
  assert.equal(rows[1].full, 25);
});

test('normalizeExamMarks returns no rows for an empty reply', () => {
  assert.deepEqual(normalizeExamMarks({}), { rows: [] });
  assert.deepEqual(normalizeExamMarks(null), { rows: [] });
});
