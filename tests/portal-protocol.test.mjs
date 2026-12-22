import assert from 'node:assert/strict';
import test from 'node:test';
import {
  dateSequence, istParts, localName, normalizeAttendance, normalizeAttendanceMeta, normalizeExamEvents,
  normalizeExamSchedule, normalizeSession, normalizeSgpa, openPayload, parsePortalDate, portalErrorMessage,
  sealPayload, splitSubject, tokenExpiry,
} from '../lib/portal/protocol.mjs';

test('date sequence uses IST, not the host clock', () => {
  // 20:00 UTC on 21 Dec is already 22 Dec (a Tuesday) in India.
  const late = new Date('2026-12-21T20:00:00Z');
  assert.deepEqual(istParts(late), { day: 22, month: 12, year: 2026, weekday: 2 });
  // d0 m0 y0 weekday d1 m1 y1 → 2,1,2,2,2,2,6
  assert.equal(dateSequence(late), '2122226');
  assert.equal(dateSequence(new Date('2027-03-05T04:00:00Z')), '0025537');
});

test('payloads round-trip and are date-keyed', async () => {
  const when = new Date('2026-12-22T05:00:00Z');
  const sealed = await sealPayload({ username: 'abc', usertype: 'S' }, when);
  assert.match(sealed, /^[A-Za-z0-9+/]+=*$/);
  assert.deepEqual(await openPayload(sealed, when), { username: 'abc', usertype: 'S' });
  await assert.rejects(() => openPayload(sealed, new Date('2026-12-23T05:00:00Z')));
});

test('local name header is fresh base64 each time', async () => {
  const [a, b] = await Promise.all([localName(), localName()]);
  assert.match(a, /^[A-Za-z0-9+/]+=*$/);
  assert.notEqual(a, b);
});

test('token expiry is read from the JWT payload', () => {
  const payload = btoa(JSON.stringify({ exp: 1_800_000_000 })).replace(/=+$/, '');
  assert.equal(tokenExpiry(`x.${payload}.y`)?.getTime(), 1_800_000_000_000);
  assert.equal(tokenExpiry('garbage'), null);
});

test('session normalisation requires a token and institute', () => {
  assert.equal(normalizeSession({}), null);
  const session = normalizeSession({ token: 'a.b.c', institutelist: [{ label: 'JIIT', value: 'I1' }], memberid: 'M', clientid: 'C', membertype: 'S', name: 'Asha', enrollmentno: '99' });
  assert.equal(session?.instituteId, 'I1');
  assert.equal(session?.enrollmentNo, '99');
});

test('subject labels are split and title-cased', () => {
  assert.deepEqual(splitSubject('DATA STRUCTURES AND ALGORITHMS(15B11CI311)'), { name: 'Data Structures and Algorithms', code: '15B11CI311' });
  assert.deepEqual(splitSubject('Physics Lab'), { name: 'Physics Lab', code: '' });
});

test('attendance combines components and tolerates gaps', () => {
  const [row, partial] = normalizeAttendance({
    studentattendancelist: [
      { subjectcode: 'MATHS(M1)', subjectid: 'S1', Ltotalclass: '30', Ltotalpres: 24, Ttotalclass: 10, Ttotalpres: 9, LTpercantage: '82.5' },
      { subjectcode: 'LAB(P1)', Ppercentage: 90 },
    ],
  });
  assert.equal(row.held, 40);
  assert.equal(row.attended, 33);
  assert.equal(row.percentage, 82.5);
  assert.equal(row.components.length, 2);
  assert.equal(partial.held, null);
  assert.equal(partial.percentage, 90);
  assert.deepEqual(normalizeAttendance(null), []);
});

test('attendance meta, exam events and schedule', () => {
  assert.deepEqual(normalizeAttendanceMeta({ headerlist: [{ stynumber: 5 }], semlist: [{ registrationid: 'R', registrationcode: '2026ODDSEM' }, { registrationid: '' }] }), { styNumber: '5', semesters: [{ id: 'R', code: '2026ODDSEM' }] });
  assert.equal(normalizeExamEvents({ eventcode: { examevent: [{ exameventid: 'E', exameventdesc: 'T2', registrationid: 'R' }] } })[0].name, 'T2');
  const [slot] = normalizeExamSchedule({ subjectinfo: [{ subjectdesc: 'OS(CS1)', datetime: '05/01/2027', datetimeupto: '05/01/2027 10:00 AM - 11:30 AM', roomcode: 'G1' }] });
  assert.equal(slot.date, '2027-01-05');
  assert.equal(slot.start, '10:00 AM');
  assert.equal(slot.end, '11:30 AM');
  assert.equal(slot.room, 'G1');
  assert.equal(parsePortalDate('nope'), null);
});

test('sgpa rows are sorted and numeric', () => {
  assert.deepEqual(normalizeSgpa({ semesterList: [{ stynumber: 2, sgpa: '8.1', cgpa: '8.0' }, { stynumber: 1, sgpa: 7.9, cgpa: 7.9, totalcoursecredit: 22 }] }).map(row => [row.semester, row.sgpa, row.credits]), [[1, 7.9, 22], [2, 8.1, null]]);
});

test('portal errors become short safe messages', () => {
  assert.equal(portalErrorMessage({ status: { responseStatus: 'Failure', errors: ['Invalid   Captcha'] } }), 'Invalid Captcha');
  assert.equal(portalErrorMessage({}), null);
});

test('registrations are de-duplicated and newest first', async () => {
  const { normalizeRegistrations } = await import('../lib/portal/protocol.mjs');
  const list = normalizeRegistrations({ registrations: [
    { registrationid: 'A', registrationcode: '2025ODDSEM' },
    { registrationid: 'B', registrationcode: '2026EVESEM' },
    { registrationid: 'A', registrationcode: '2025ODDSEM' },
    { registrationcode: 'NOID' },
  ] });
  assert.deepEqual(list.map(item => item.id), ['B', 'A']);
  assert.deepEqual(normalizeRegistrations({ registrationcodelist: [{ registrationid: 'C', registrationcode: 'X' }] }), [{ id: 'C', code: 'X' }]);
});

test('grade card rows keep grade, points and credits', async () => {
  const { normalizeGradeCard } = await import('../lib/portal/protocol.mjs');
  const card = normalizeGradeCard({ gradecard: [
    { subjectcode: '15B11CI311', subjectdesc: 'DATA STRUCTURES', grade: 'A+', gradepoint: '9', coursecreditpoint: '4' },
    { subjectdesc: 'ENGINEERING MATHS(15B11MA111)', grade: '', earnedcredit: 3 },
  ] });
  assert.equal(card.subjects[0].name, 'Data Structures');
  assert.equal(card.subjects[0].gradePoint, 9);
  assert.equal(card.subjects[0].credits, 4);
  assert.equal(card.subjects[1].code, '15B11MA111');
  assert.equal(card.subjects[1].grade, null);
  assert.deepEqual(normalizeGradeCard({}), { subjects: [] });
});

test('faculty list groups teachers by subject', async () => {
  const { normalizeFaculties } = await import('../lib/portal/protocol.mjs');
  const result = normalizeFaculties({ totalcreditpoints: '22', registrations: [
    { subjectcode: 'CI311', subjectdesc: 'DATA STRUCTURES', employeename: 'Dr A', subjectcomponentcode: 'L', credits: 4 },
    { subjectcode: 'CI311', subjectdesc: 'DATA STRUCTURES', employeename: 'Dr B', subjectcomponentcode: 'P', credits: 4 },
    { subjectcode: 'CI311', subjectdesc: 'DATA STRUCTURES', employeename: 'Dr A', subjectcomponentcode: 'L', credits: 4 },
  ] });
  assert.equal(result.totalCredits, 22);
  assert.equal(result.subjects.length, 1);
  assert.deepEqual(result.subjects[0].teachers, [{ name: 'Dr A', component: 'L' }, { name: 'Dr B', component: 'P' }]);
});

test('fee summary totals amounts and dues', async () => {
  const { normalizeFeeSummary } = await import('../lib/portal/protocol.mjs');
  const fees = normalizeFeeSummary({ feesummarydata: [
    { semestercode: '2026EVESEM', feeheaddesc: 'Tuition', feeamount: '100000', receiveamount: '60000', dueamount: '40000' },
    { semestercode: '2026EVESEM', feehead: 'Hostel', feeamount: 50000, receiveamount: 50000, dueamount: 0 },
  ] });
  assert.deepEqual(fees.totals, { amount: 150000, received: 110000, due: 40000 });
  assert.equal(fees.rows[1].head, 'Hostel');
});

test('hostel detail parses dates and handles day scholars', async () => {
  const { normalizeHostel } = await import('../lib/portal/protocol.mjs');
  const room = normalizeHostel({ presenthosteldetail: { hosteldescription: 'H4', hosteltypedesc: 'Boys', floor: '2', roomdesc: '214', bedno: 'B', dateofallotment: '01/07/2026', allotedtilldate: '30/06/2027' } });
  assert.equal(room.room, '214');
  assert.equal(room.allottedOn, '2026-07-01');
  assert.equal(room.until, '2027-06-30');
  assert.equal(normalizeHostel({}), null);
  assert.equal(normalizeHostel({ presenthosteldetail: { hosteldescription: '' } }), null);
});
