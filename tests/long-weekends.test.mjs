import test from 'node:test';
import assert from 'node:assert/strict';
import { longWeekends } from '../lib/calendar/long-weekends.mjs';

// 2026-10-02 is a Friday; 2026-12-25 a Friday; 2027-01-26 a Tuesday.
const holidays = [
  { start: '2026-10-02', title: 'Gandhi Jayanti' },
  { start: '2026-12-25', title: 'Christmas' },
  { start: '2027-01-26', title: 'Republic Day' },
];

test('a Friday holiday makes a three-day weekend when Saturday is off', () => {
  const w = longWeekends(holidays, '2026-09-01', { untilYmd: '2026-12-31' });
  assert.deepEqual(w.map(x => [x.start, x.end, x.days, x.bridge]), [
    ['2026-10-02', '2026-10-04', 3, null],
    ['2026-12-25', '2026-12-27', 3, null],
  ]);
});

test('a Tuesday holiday suggests taking Monday off for four days', () => {
  const w = longWeekends(holidays, '2027-01-01', { untilYmd: '2027-02-28' });
  assert.deepEqual(w.map(x => [x.start, x.end, x.days, x.bridge, x.holidays]), [['2027-01-23', '2027-01-26', 4, '2027-01-25', ['Republic Day']]]);
});

test('with Saturday classes, a Friday holiday is only a bridge to Sunday no more', () => {
  const w = longWeekends(holidays, '2026-09-01', { untilYmd: '2026-10-31', saturdayOff: false });
  // Fri holiday, Sat classes, Sun off: no three-day run and the gap (Saturday) leads to only 3 days.
  assert.deepEqual(w, []);
});

test('a plain weekend inside a bridge window is not listed twice', () => {
  const w = longWeekends([
    { start: '2027-04-14', title: 'Ambedkar Jayanti' }, { start: '2027-04-15', title: 'Ram Navami' }, { start: '2027-04-19', title: 'Mahavir Jayanti' },
  ], '2027-04-01', { untilYmd: '2027-04-30' });
  assert.deepEqual(w.map(x => [x.start, x.end, x.bridge]), [['2027-04-14', '2027-04-19', '2027-04-16']]);
});

test('windows inside an official break are left out', () => {
  const w = longWeekends(holidays, '2026-12-01', { untilYmd: '2026-12-31', breaks: [{ start: '2026-12-15', end: '2027-01-03' }] });
  assert.deepEqual(w, []);
});
