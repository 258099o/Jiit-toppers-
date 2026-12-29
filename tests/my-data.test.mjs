import assert from 'node:assert/strict';
import test from 'node:test';
import { aboutMyData, myDataFacts } from '../lib/assistant/my-data.mjs';

test('questions about the student are recognised', () => {
  for (const q of ['what is my attendance', 'can I bunk DBMS tomorrow?', 'when is my next exam', 'what is my sgpa', 'which subject is my lowest', 'what class do I have next']) assert.ok(aboutMyData(q), q);
  for (const q of ['explain dijkstra', 'what is a binary tree', 'solve x^2 = 4']) assert.ok(!aboutMyData(q), q);
});

test('attendance facts say what can be skipped or must be attended', () => {
  const text = myDataFacts({
    today: '2026-12-23',
    record: {
      attendance: { savedAt: '2026-12-20T10:00:00Z', subjects: [
        { name: 'DBMS', code: '15B11CI312', held: 40, attended: 36, percentage: 90 },
        { name: 'Physics', code: '15B11PH111', held: 40, attended: 26, percentage: 65 },
      ] },
      exams: { savedAt: '2026-12-20T10:00:00Z', events: [{ name: 'T3', slots: [
        { name: 'DBMS', code: '15B11CI312', date: '2027-01-08', start: '10:00', room: 'G1', seat: '14' },
        { name: 'Old', code: 'X', date: '2026-11-01', start: '10:00', room: null, seat: null },
      ] }] },
      results: { savedAt: '2026-12-20T10:00:00Z', semesters: [{ semester: 2, sgpa: 8.4, cgpa: 8.1 }] },
    },
    timetable: [{ day: 1, start: '09:00', end: '09:50', subject: 'DBMS', kind: 'lecture', room: 'CR4' }],
    tasks: [{ title: 'Revise joins', dueDate: '2027-01-05', completed: false }, { title: 'Done one', dueDate: '', completed: true }],
  });
  // Lowest first.
  assert.ok(text.indexOf('Physics') < text.indexOf('DBMS (15B11CI312): 90%'));
  assert.match(text, /Physics \(15B11PH111\): 65% \(26\/40\), below 75%: attend the next 16 in a row/);
  assert.match(text, /DBMS \(15B11CI312\): 90% \(36\/40\), can miss 8 more/);
  assert.match(text, /2027-01-08 10:00: DBMS \(15B11CI312\), T3, room G1, seat 14/);
  assert.doesNotMatch(text, /Old/);
  assert.match(text, /semester 2 SGPA 8.4, CGPA 8.1/);
  assert.match(text, /Mon 09:00-09:50: DBMS lecture, CR4/);
  assert.match(text, /Revise joins, due 2027-01-05/);
  assert.doesNotMatch(text, /Done one/);
});

test('imported data is never put down to JIIT', () => {
  const at = { savedAt: '2026-12-20T10:00:00Z', source: 'import' };
  const text = myDataFacts({ today: '2026-12-23', record: {
    attendance: { ...at, subjects: [{ name: 'DBMS', code: 'A1', held: 40, attended: 36, percentage: 90 }] },
    exams: { ...at, events: [{ name: 'T3', slots: [{ name: 'DBMS', code: 'A1', date: '2027-01-08', start: '10:00', room: null, seat: null }] }] },
    marks: { ...at, rows: [{ code: 'A1', subject: 'DBMS', exam: 'T1', obtained: 12, full: 20 }] },
    results: { ...at, semesters: [{ semester: 2, sgpa: 8.4, cgpa: 8.1 }] },
  } });
  assert.equal(text.match(/imported/g).length, 4);
  assert.doesNotMatch(text, /from the JIIT/);
});

test('no data gives no facts', () => {
  assert.equal(myDataFacts({ today: '2026-12-23' }), '');
});

test('Topper can tell a student their predicted grades', async () => {
  const { myDataFacts } = await import('../lib/assistant/my-data.mjs');
  const record = {
    gradeCards: { savedAt: 'x', semesters: [{ code: 'S1', subjects: [{ code: '15B11CI111', name: 'SDF', grade: 'A+', gradePoint: 10, credits: 4 }, { code: '15B11MA111', name: 'Maths 1', grade: 'B', gradePoint: 7, credits: 4 }] }] },
    subjects: { semesterCode: 'S2', savedAt: 'x', list: [{ code: '15B11CI211', name: 'Data Structures', credits: 4 }] },
  };
  // No marks out yet: no prediction.
  assert.match(myDataFacts({ record, today: '2026-12-23' }), /No marks are out yet/);
  // The first marks are out: predict, leaning on them.
  record.marks = { savedAt: '2026-12-20T00:00:00Z', rows: [{ code: '15B11CI211', subject: 'Data Structures', exam: 'T1', obtained: 18, full: 20 }] };
  const text = myDataFacts({ record, today: '2026-12-23' });
  assert.match(text, /Predicted grades this semester/);
  assert.match(text, /Data Structures: A/);
  assert.match(text, /Predicted SGPA/);
});
