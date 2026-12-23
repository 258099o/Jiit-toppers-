import test from 'node:test';
import assert from 'node:assert/strict';
import { forecastAttendance, semesterEnd } from '../lib/attendance/forecast.mjs';

test('semester end follows JIIT odd and even semesters', () => {
  assert.equal(semesterEnd('2026-09-10'), '2026-12-05');
  assert.equal(semesterEnd('2027-02-01'), '2027-05-15');
});

test('attendance is projected from the student\'s own recent pace', () => {
  // 3 classes a week; was perfect, then missed everything for three weeks.
  const series = [
    { date: '2026-08-01', held: 10, attended: 10 },
    { date: '2026-08-29', held: 22, attended: 22 },
    { date: '2026-09-19', held: 31, attended: 22 },
  ];
  const f = forecastAttendance(series, { today: '2026-09-19', end: '2026-12-05', target: 75 });
  assert.equal(f.now, 71);
  assert.ok(f.projected < f.now, `slipping: ${f.projected}`);
  assert.equal(f.onTrack, false);
  assert.ok(f.needOfLeft.possible);
  assert.ok(f.classesLeft > 20 && f.classesLeft < 40, String(f.classesLeft));
  // A steady attender stays steady.
  const steady = forecastAttendance([{ date: '2026-08-01', held: 10, attended: 9 }, { date: '2026-09-19', held: 30, attended: 27 }], { today: '2026-09-19', end: '2026-12-05' });
  assert.ok(Math.abs(steady.projected - 90) < 1.5, String(steady.projected));
  assert.equal(forecastAttendance([], { today: '2026-09-19' }), null);
});
