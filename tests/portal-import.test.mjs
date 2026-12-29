import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRows, parsePortalText, readDate } from '../lib/portal/import-text.mjs';

// Every page below is made up. The headings follow the portal's field names
// (lib/portal/protocol.mjs); nobody has yet given us a real copied page.
const ATTENDANCE = [
  'JIIT Student Portal', 'Name: EXAMPLE STUDENT', 'Enrollment No: 99250121001', 'Semester\t2026ODDSEM',
  'Sr No\tSubject\tAttendance (Lecture & Tutorial)(%)\tLecture(%)\tTutorial(%)\tPractical(%)',
  '1\tDATA STRUCTURES(15B11CI311)\t82.5\t85\t75\t',
  '2\tDATA STRUCTURES LAB(15B17CI371)\t\t\t\t91.7',
  '3\tPROBABILITY AND STATISTICS(15B11MA301)\t70\t70.0\t70\t',
  'Showing 1 to 3 of 3 entries',
].join('\n');

test('a copied attendance page is read by its headings', () => {
  const page = parsePortalText(ATTENDANCE);
  assert.equal(page.ok, true);
  assert.equal(page.kind, 'attendance');
  assert.equal(page.semesterCode, '2026ODDSEM');
  assert.equal(page.enrollmentNo, '99250121001');
  assert.equal(page.skipped, 0);
  assert.deepEqual(page.rows.map(row => [row.name, row.code, row.percentage]), [
    ['Data Structures', '15B11CI311', 82.5], ['Data Structures Lab', '15B17CI371', 91.7], ['Probability and Statistics', '15B11MA301', 70],
  ]);
  assert.deepEqual(page.rows[1].components.map(part => part.key), ['P']);
});

test('class counts are read when the page has them, and must agree with its percentage', () => {
  const page = parsePortalText('Subject\tTotal Classes\tPresent\tPercentage\nDATA STRUCTURES(A1)\t40\t34\t85\nPHYSICS(B1)\t40\t34\t60\nMATHS(C1)\t20\t10\t50');
  assert.deepEqual(page.rows.map(row => [row.code, row.held, row.attended]), [['A1', 40, 34], ['C1', 20, 10]]);
  assert.equal(page.skipped, 1);
});

test('one cell per line, as some phones paste', () => {
  const page = parsePortalText('Sr No\n\nSubject\n\nLecture(%)\n\nTutorial(%)\n\n1\n\nDATA STRUCTURES(15B11CI311)\n\n85\n\n75\n\n2\n\nPHYSICS(15B11PH111)\n\n60\n\n70\n');
  assert.deepEqual(page.rows.map(row => [row.code, row.percentage, row.components.length]), [['15B11CI311', 85, 2], ['15B11PH111', 60, 2]]);
});

test('a blank cell lost by the phone never shifts a number into the wrong column', () => {
  // Row 1 has no tutorial: its next line is row 2's serial number, which must not become a percentage.
  const page = parsePortalText('Sr No\nSubject\nLecture(%)\nTutorial(%)\n1\nDATA STRUCTURES(15B11CI311)\n85\n2\nPHYSICS(15B11PH111)\n60\n70\n3\nMATHS(15B11MA111)\n90\n95');
  assert.deepEqual(page.rows.map(row => row.code), ['15B11PH111', '15B11MA111']);
  assert.equal(page.skipped, 1);
});

test('a row lost that way is always counted, even without a subject code', () => {
  const page = parsePortalText('Semester\nSGPA\nCGPA\nCredits\n1\n8.1\n8.1\n2\n7.9\n8.0\n22\n3\n8\n8\n21\n4\n9');
  assert.deepEqual(page.rows.map(row => [row.semester, row.sgpa, row.credits]), [[2, 7.9, 22], [3, 8, 21]]);
  assert.equal(page.skipped, 2);
});

test('marks: one row per exam, or one column per exam', () => {
  const long = parsePortalText('Subject\tExam Event\tMarks Obtained\tFull Marks\nDATA STRUCTURES(15B11CI311)\tT1\t14.5\t20\nPHYSICS(15B11PH111)\tT1\tAB\t20');
  assert.deepEqual(long.rows, [
    { code: '15B11CI311', subject: 'Data Structures', exam: 'T1', obtained: 14.5, full: 20 },
    { code: '15B11PH111', subject: 'Physics', exam: 'T1', obtained: null, full: 20 },
  ]);
  const wide = parsePortalText('Subject Code\tSubject Name\tT1 (20)\tT2 (20)\tEnd Term (35)\n15B11CI311\tData Structures\t14.5\t16\t\n15B11PH111\tPhysics\t12/20\t\t');
  assert.deepEqual(wide.rows.map(row => [row.code, row.exam, row.obtained, row.full]), [['15B11CI311', 'T1', 14.5, 20], ['15B11CI311', 'T2', 16, 20], ['15B11PH111', 'T1', 12, 20]]);
});

test('results and the datesheet', () => {
  const results = parsePortalText('Semester\tSGPA\tCGPA\tTotal Credits\n2\t7.9\t8.0\t22\n1\t8.1\t8.1\t21');
  assert.deepEqual(results.rows.map(row => [row.semester, row.sgpa, row.credits]), [[1, 8.1, 21], [2, 7.9, 22]]);
  const exams = parsePortalText('Subject\tDate\tTime\tRoom No\tSeat No\nDATA STRUCTURES(15B11CI311)\t05/02/2027\t10:00 AM - 11:00 AM\tG1\tA12\nPHYSICS(15B11PH111)\t31/02/2027\t10:00 AM\tG1\tA13');
  assert.deepEqual([exams.rows[0].date, exams.rows[0].start, exams.rows[0].end, exams.rows[0].room, exams.rows[0].seat], ['2027-02-05', '10:00 AM', '11:00 AM', 'G1', 'A12']);
  assert.equal(exams.rows.length, 1);
  assert.equal(exams.skipped, 1, 'there is no 31 February');
});

test('a partly readable page gives the good rows and says how many were left out', () => {
  const page = parsePortalText(`${ATTENDANCE}\n4\tPHYSICS(15B11PH111)\t182\t85\t75\t\n`);
  assert.equal(page.rows.length, 3);
  assert.equal(page.skipped, 1);
});

test('a subject listed twice with different numbers is left out', () => {
  const page = parsePortalText(`${ATTENDANCE}\n4\tDATA STRUCTURES(15B11CI311)\t50\t50\t50\t\n`);
  assert.ok(!page.rows.some(row => row.code === '15B11CI311'));
  assert.equal(page.skipped, 1);
});

test('what cannot be read with certainty is refused, with a next step', () => {
  const refused = {
    empty: ' \n ',
    'sign-in': 'JIIT Student Portal\nSign in with Google\nEnter captcha',
    'no-table': 'DATA STRUCTURES(15B11CI311)\t82.5\t85\t75',
    'no-rows': 'Sr No\tSubject\tLecture(%)\tTutorial(%)\nLoading…',
    unclear: 'Subject\tLecture(%)\nMATHS(A1)\t90\nPHYSICS(B1)\tninety\nENGLISH(C1)\t85 90',
    'too-long': 'x'.repeat(200_001),
  };
  for (const [reason, text] of Object.entries(refused)) {
    const page = parsePortalText(text);
    assert.equal(page.ok, false, reason);
    assert.equal(page.reason, reason);
    assert.ok(page.message && page.next, reason);
  }
  assert.equal(parsePortalText('Subject\tLecture(%)\tLecture(%)\nMATHS(A1)\t90\t80').ok, false, 'two columns with one heading');
  assert.equal(parsePortalText('Attendance is 85% in Data Structures and I had 3 classes on Monday.').ok, false);
  assert.equal(parsePortalText(null).ok, false);
});

test('an open semester drop-down leaves the semester for the student to fill in', () => {
  assert.equal(parsePortalText(`2026ODDSEM\n2026EVESEM\n${ATTENDANCE}`).semesterCode, '');
});

test('dates', () => {
  assert.equal(readDate('05-Feb-2027 10:00'), '2027-02-05');
  assert.equal(readDate('5/2/2027'), '2027-02-05');
  assert.equal(readDate('45/13/2027'), null);
  assert.equal(readDate('soon'), null);
});

test('edited rows are checked again before they are saved', () => {
  const row = { subjectId: '', code: 'A1', name: 'Maths', held: 10, attended: 8, percentage: 80, components: [] };
  assert.deepEqual(checkRows('attendance', [row]), {});
  assert.deepEqual(Object.keys(checkRows('attendance', [row, row, { ...row, code: 'B', attended: 11 }, { ...row, code: 'C', held: null }, { ...row, code: 'D', name: ' ' }, { ...row, code: 'E', percentage: Number.NaN }])), ['1', '2', '3', '4', '5']);
  assert.deepEqual(Object.keys(checkRows('marks', [{ code: '', subject: 'Maths', exam: '', obtained: 1, full: 2 }, { code: '', subject: 'Maths', exam: 'T1', obtained: 3, full: 2 }])), ['0', '1']);
  assert.deepEqual(Object.keys(checkRows('results', [{ semester: 1, sgpa: 11, cgpa: 8, credits: null }])), ['0']);
  assert.deepEqual(Object.keys(checkRows('exams', [{ name: 'Maths', code: '', date: null }])), ['0']);
});
