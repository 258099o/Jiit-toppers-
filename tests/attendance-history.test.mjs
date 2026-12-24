import test from 'node:test';
import assert from 'node:assert/strict';
import { attendanceRisk, latestSubjects, recentChange, recordAttendance, subjectSeries } from '../lib/attendance/history.mjs';

const dsa = (held, attended) => ({ code: 'CS201', name: 'Data Structures', held, attended });

test('records one entry per day and starts fresh for a new semester', () => {
  let h = recordAttendance(null, '2026EVESEM', [dsa(20, 18)], '2026-12-01');
  h = recordAttendance(h, '2026EVESEM', [dsa(22, 19)], '2026-12-01');
  h = recordAttendance(h, '2026EVESEM', [dsa(24, 21)], '2026-12-03');
  assert.deepEqual(Object.keys(h.days), ['2026-12-01', '2026-12-03']);
  assert.deepEqual(h.days['2026-12-01'].CS201.slice(0, 2), [22, 19]);
  const next = recordAttendance(h, '2027ODDSEM', [dsa(2, 2)], '2027-01-10');
  assert.deepEqual(Object.keys(next.days), ['2027-01-10']);
});

test('ignores subjects without class counts', () => {
  const h = recordAttendance(null, 'S', [{ code: 'X', name: 'X', held: null, attended: null }], '2026-12-01');
  assert.deepEqual(h.days, {});
});

test('risk: below target, one absence from dropping, and safe with skip counts', () => {
  const r = attendanceRisk([
    { key: 'a', name: 'A', held: 40, attended: 28 }, // 70%: below 75
    { key: 'b', name: 'B', held: 40, attended: 30 }, // 75% exactly: missing one drops it
    { key: 'c', name: 'C', held: 40, attended: 36 }, // 90%: can miss 8 (36/48 = 75%)
  ], 75);
  assert.deepEqual(r.below.map(x => [x.key, x.mustAttend]), [['a', 8]]); // (28+8)/(40+8) = 75%
  assert.deepEqual(r.atRisk.map(x => x.key), ['b']);
  assert.deepEqual(r.safe.map(x => [x.key, x.canMiss]), [['c', 8]]);
});

test('series, latest and weekly change', () => {
  let h = recordAttendance(null, 'S', [dsa(10, 9)], '2026-12-01');
  h = recordAttendance(h, 'S', [dsa(20, 16)], '2026-12-08');
  const s = subjectSeries(h, 'CS201');
  assert.equal(s.length, 2);
  assert.equal(recentChange(s, 7), -10);
  assert.deepEqual(latestSubjects(h).map(x => [x.key, x.held, x.attended]), [['CS201', 20, 16]]);
});
