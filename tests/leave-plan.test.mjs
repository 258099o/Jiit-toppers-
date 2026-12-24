import test from 'node:test';
import assert from 'node:assert/strict';
import { classesToRecover, closedDates, leavePlan } from '../lib/attendance/leave-plan.mjs';

const timetable = [
  { day: 1, code: '15B11CI311', subject: 'Data Structures' },
  { day: 3, code: '15B11CI311', subject: 'Data Structures' },
  { day: 2, code: '15B11MA301', subject: 'Probability' },
];
const rows = [
  { key: '15B11CI311', name: 'Data Structures', held: 20, attended: 17 },
  { key: '15B11MA301', name: 'Probability', held: 20, attended: 15 },
];

test('counts the classes in the range, skipping Sundays and closed days', () => {
  // Mon 2027-02-01 to Sun 2027-02-07; Wednesday the 3rd is a holiday.
  const plan = leavePlan(timetable, rows, '2027-02-01', '2027-02-07', { closed: new Set(['2027-02-03']) });
  assert.equal(plan.ok, true);
  assert.equal(plan.classes, 2);
  assert.deepEqual(plan.closedDays, ['2027-02-03']);
  const ds = plan.subjects.find(s => s.code === '15B11CI311');
  assert.equal(ds.classes, 1);
  assert.ok(Math.abs(ds.after - (17 / 21) * 100) < 1e-9);
  assert.equal(ds.safe, true);
  const prob = plan.subjects.find(s => s.code === '15B11MA301');
  assert.equal(prob.safe, false);
  assert.equal(plan.verdict, 'risky');
  // 15 of 21: needs n with (15 + n) / (21 + n) >= 0.75, so n = 3.
  assert.equal(prob.recover, 3);
});

test('recovery count and date checks', () => {
  assert.equal(classesToRecover(15, 21, 75), 3);
  assert.equal(classesToRecover(18, 20, 75), 0);
  assert.equal(leavePlan(timetable, rows, '2027-02-07', '2027-02-01').reason, 'END_BEFORE_START');
  assert.equal(leavePlan(timetable, rows, 'x', '2027-02-01').reason, 'INVALID_DATE');
  assert.equal(leavePlan(timetable, rows, '2027-01-01', '2027-04-01').reason, 'TOO_LONG');
});

test('holidays and breaks expand to every date they cover', () => {
  const closed = closedDates([{ start: '2026-11-07', end: '2026-11-09' }, { start: '2026-12-25' }]);
  assert.deepEqual([...closed], ['2026-11-07', '2026-11-08', '2026-11-09', '2026-12-25']);
});

test('suggests trips that lean on holidays and never break the target', async () => {
  const { suggestLeaves } = await import('../lib/attendance/leave-plan.mjs');
  const healthy = [
    { key: '15B11CI311', name: 'Data Structures', held: 40, attended: 38 },
    { key: '15B11MA301', name: 'Probability', held: 40, attended: 37 },
  ];
  // Friday 2027-02-12 is a holiday.
  const trips = suggestLeaves(timetable, healthy, '2027-02-01', { closed: new Set(['2027-02-12']), horizon: 21 });
  assert.ok(trips.length >= 1 && trips.length <= 3);
  for (const t of trips) {
    assert.ok(t.restDays >= 1 && t.classes >= 1);
    assert.notEqual(t.verdict, 'risky');
  }
  for (let i = 1; i < trips.length; i += 1) assert.ok(trips[i].from > trips[i - 1].to, 'trips overlap');
  // Too little attendance: nothing is safe to suggest.
  const tight = [{ key: '15B11CI311', name: 'Data Structures', held: 40, attended: 30 }, { key: '15B11MA301', name: 'Probability', held: 40, attended: 30 }];
  assert.deepEqual(suggestLeaves(timetable, tight, '2027-02-01', { horizon: 21 }), []);
});
