import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectClashes, isoDay, minutesOf, normaliseSlot, nowAndNext, parseDay, parseTimetableCsv, slotsForDay, sortSlots, toCsv, toIcs,
} from '../lib/timetable/timetable.mjs';

const slot = (input) => {
  const result = normaliseSlot(input);
  assert.equal(result.ok, true, JSON.stringify(input));
  return result.slot;
};

const week = [
  slot({ day: 1, start: '09:00', end: '09:50', subject: 'Data Structures', kind: 'lecture', room: 'G6' }),
  slot({ day: 1, start: '11:00', end: '12:50', subject: 'DS Lab', kind: 'lab', room: 'CL3' }),
  slot({ day: 3, start: '10:00', end: '10:50', subject: 'Maths 2', kind: 'tutorial' }),
  slot({ day: 5, start: '14:00', end: '14:50', subject: 'Physics' }),
];

test('times parse to minutes and reject nonsense', () => {
  assert.equal(minutesOf('09:05'), 545);
  assert.equal(minutesOf('9:05'), 545);
  assert.equal(minutesOf('23:59'), 1439);
  for (const bad of ['24:00', '12:60', '1200', '', 'noon']) assert.equal(minutesOf(bad), null);
});

test('days accept numbers and names', () => {
  assert.equal(parseDay(1), 1);
  assert.equal(parseDay('7'), 7);
  assert.equal(parseDay('Mon'), 1);
  assert.equal(parseDay('thursday'), 4);
  assert.equal(parseDay('Su'), null);
  assert.equal(parseDay('Funday'), null);
  assert.equal(parseDay(8), null);
});

test('isoDay maps Sunday to 7 and Monday to 1', () => {
  assert.equal(isoDay(new Date(2026, 11, 20)), 7);
  assert.equal(isoDay(new Date(2026, 11, 21)), 1);
});

test('a slot is cleaned and validated', () => {
  const result = normaliseSlot({ day: 'Tue', start: '8:00', end: '08:50', subject: '  Operating   Systems ', kind: 'LAB', room: ' LT-1 ' });
  assert.equal(result.ok, true);
  assert.deepEqual({ ...result.slot, id: undefined }, {
    id: undefined, day: 2, start: '08:00', end: '08:50', subject: 'Operating Systems', code: '', kind: 'lab', room: 'LT-1', teacher: '',
  });
  assert.deepEqual(normaliseSlot({ day: 2, start: '10:00', end: '09:00', subject: 'X' }), { ok: false, reason: 'END_BEFORE_START' });
  assert.deepEqual(normaliseSlot({ day: 2, start: '10:00', end: '11:00', subject: '  ' }), { ok: false, reason: 'NO_SUBJECT' });
  assert.deepEqual(normaliseSlot({ day: 0, start: '10:00', end: '11:00', subject: 'X' }), { ok: false, reason: 'INVALID_DAY' });
  assert.equal(normaliseSlot({ day: 1, start: '10:00', end: '11:00', subject: 'X', kind: 'seminar' }).slot.kind, 'lecture');
});

test('slots sort by day then time, and filter by day', () => {
  const shuffled = [week[3], week[1], week[2], week[0]];
  assert.deepEqual(sortSlots(shuffled).map((s) => s.subject), ['Data Structures', 'DS Lab', 'Maths 2', 'Physics']);
  assert.deepEqual(slotsForDay(week, 1).map((s) => s.subject), ['Data Structures', 'DS Lab']);
  assert.deepEqual(slotsForDay(week, 7), []);
});

test('now and next during a class, between classes and over the weekend', () => {
  // Monday 21 Dec 2026, 09:20: in Data Structures, DS Lab next in 100 minutes.
  let result = nowAndNext(week, new Date(2026, 11, 21, 9, 20));
  assert.equal(result.current?.subject, 'Data Structures');
  assert.equal(result.next?.slot.subject, 'DS Lab');
  assert.equal(result.next?.inMinutes, 100);

  // Monday 13:00: nothing now, next is Wednesday's tutorial.
  result = nowAndNext(week, new Date(2026, 11, 21, 13, 0));
  assert.equal(result.current, null);
  assert.equal(result.next?.slot.subject, 'Maths 2');
  assert.equal(result.next?.dayOffset, 2);
  assert.equal(result.next?.inMinutes, 2 * 1440 + 600 - 780);

  // Saturday: the next class wraps round to Monday.
  result = nowAndNext(week, new Date(2026, 11, 26, 12, 0));
  assert.equal(result.next?.slot.subject, 'Data Structures');
  assert.equal(result.next?.dayOffset, 2);

  // A class that ends now is no longer current.
  assert.equal(nowAndNext(week, new Date(2026, 11, 21, 9, 50)).current, null);
  assert.deepEqual(nowAndNext([], new Date()), { current: null, next: null });
});

test('overlapping classes on the same day are reported', () => {
  const clash = slot({ day: 1, start: '09:30', end: '10:20', subject: 'Club meet' });
  const touching = slot({ day: 1, start: '09:50', end: '10:40', subject: 'Back to back' });
  assert.deepEqual(detectClashes(week), []);
  const pairs = detectClashes([...week, clash, touching]);
  assert.equal(pairs.length, 2);
  assert.ok(pairs.some(([a, b]) => [a, b].includes(clash.id) && [a, b].includes(week[0].id)));
  assert.ok(pairs.some(([a, b]) => [a, b].includes(clash.id) && [a, b].includes(touching.id)));
});

test('CSV import reads rows, reports bad lines and round-trips', () => {
  const csv = [
    'Day,Start,End,Subject,Kind,Room,Teacher,Code',
    'Mon,09:00,09:50,Data Structures,lecture,G6,"Dr. A, B",15B11CI311',
    'Wed,10:00,09:00,Broken,lecture,,,',
    'Fri,14:00,14:50,"Physics ""2""",lab,PL1,,',
    '',
  ].join('\r\n');
  const { slots, errors } = parseTimetableCsv(csv);
  assert.equal(slots.length, 2);
  assert.equal(slots[0].teacher, 'Dr. A, B');
  assert.equal(slots[1].subject, 'Physics "2"');
  assert.deepEqual(errors, [{ line: 3, reason: 'END_BEFORE_START' }]);
  const again = parseTimetableCsv(toCsv(slots));
  assert.deepEqual(again.errors, []);
  assert.deepEqual(again.slots.map(({ id, ...rest }) => rest), slots.map(({ id, ...rest }) => rest));
  assert.deepEqual(parseTimetableCsv('subject,room\nX,Y').errors, [{ line: 1, reason: 'MISSING_COLUMNS' }]);
  assert.deepEqual(parseTimetableCsv('   ').errors, [{ line: 1, reason: 'EMPTY' }]);
});

test('duplicate rows get unique ids', () => {
  const { slots } = parseTimetableCsv('day,start,end,subject\nMon,09:00,09:50,DS\nMon,09:00,09:50,DS');
  assert.equal(new Set(slots.map((s) => s.id)).size, 2);
});

test('calendar export repeats each class weekly in IST', () => {
  const result = toIcs(week.slice(0, 2), { startDate: '2026-12-23', weeks: 10, stamp: new Date(Date.UTC(2026, 11, 22, 8, 0, 0)) });
  assert.equal(result.ok, true);
  const { ics } = result;
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  // Term starts on a Wednesday, so Monday classes begin on Monday 28 December.
  assert.ok(ics.includes('DTSTART;TZID=Asia/Kolkata:20261228T090000'));
  assert.ok(ics.includes('DTEND;TZID=Asia/Kolkata:20261228T125000'));
  assert.equal(ics.match(/RRULE:FREQ=WEEKLY;COUNT=10/g)?.length, 2);
  assert.ok(ics.includes('SUMMARY:DS Lab (Lab)'));
  assert.ok(ics.includes('LOCATION:CL3'));
  assert.ok(ics.includes('DTSTAMP:20261222T080000Z'));
  assert.ok(ics.split('\r\n').every((line) => line.length <= 75));
  assert.deepEqual(toIcs(week, { startDate: '22/12/2026' }), { ok: false, reason: 'INVALID_DATE' });
});
