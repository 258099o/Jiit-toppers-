import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoomIndex, freeFor, normaliseRoom, roomsAt, roomsFromTimetable, serialiseIndex, blockOf, DAY_END } from '../lib/rooms/free-rooms.mjs';

test('room names are normalised and non-rooms dropped', () => {
  assert.equal(normaliseRoom(' cr 4 '), 'CR-4');
  assert.equal(normaliseRoom('Cr - 4'), 'CR-4');
  assert.equal(normaliseRoom('LT1'), 'LT1');
  for (const bad of ['', '-', 'TBA', 'online', 'N/A', '??']) assert.equal(normaliseRoom(bad), null);
});

test('a shared timetable keeps only room, day and time', () => {
  const shared = roomsFromTimetable([
    { day: 1, start: '09:00', end: '09:50', subject: 'Secret subject', teacher: 'Dr X', room: 'CR-4 / LT-1' },
    { day: 1, start: '09:00', end: '09:50', room: 'cr 4' },
    { day: 2, start: '10:00', end: '09:00', room: 'G-1' },
    { day: 3, start: '11:00', end: '11:50', room: 'TBA' },
  ]);
  assert.deepEqual(shared, [
    { room: 'CR-4', day: 1, start: '09:00', end: '09:50' },
    { room: 'LT-1', day: 1, start: '09:00', end: '09:50' },
  ]);
  for (const slot of shared) assert.deepEqual(Object.keys(slot).sort(), ['day', 'end', 'room', 'start']);
});

test('reports of the same class merge, and free rooms show how long they stay free', () => {
  const a = [{ room: 'CR-4', day: 1, start: '09:00', end: '09:50' }, { room: 'CR-4', day: 1, start: '13:00', end: '13:50' }, { room: 'G-1', day: 1, start: '10:00', end: '11:50' }];
  const b = [{ room: 'CR-4', day: 1, start: '09:00', end: '09:50' }, { room: 'LT-1', day: 2, start: '09:00', end: '09:50' }];
  const rooms = serialiseIndex(buildRoomIndex([a, b]));
  assert.deepEqual(rooms.map(r => r.room), ['CR-4', 'G-1', 'LT-1']);
  assert.equal(rooms[0].busy.filter(x => x.day === 1)[0].reports, 2);

  const at915 = roomsAt(rooms, 1, 9 * 60 + 15);
  assert.deepEqual(at915.map(r => [r.room, r.free]), [['LT-1', true], ['G-1', true], ['CR-4', false]]);
  assert.equal(at915.find(r => r.room === 'LT-1').freeUntil, DAY_END);
  assert.equal(at915.find(r => r.room === 'G-1').freeUntil, 10 * 60);
  assert.equal(at915.find(r => r.room === 'CR-4').busyUntil, 9 * 60 + 50);

  // Need a room for an hour from 9:15: G-1 frees up at 10:00, so it does not count.
  assert.deepEqual(freeFor(rooms, 1, 9 * 60 + 15, 60).map(r => r.room), ['LT-1']);
});

test('rooms group by block', () => {
  assert.equal(blockOf('CR-4'), 'CR');
  assert.equal(blockOf('G-12'), 'G');
  assert.equal(blockOf('LT1'), 'LT');
  assert.equal(blockOf('123'), '123');
});

import { buildTeachers, searchTeachers, teacherAt, teacherKey } from '../lib/rooms/free-rooms.mjs';

test('teacher names merge across titles and dots, and search finds them', () => {
  assert.equal(teacherKey('Dr. A. K. Sharma'), teacherKey('a k sharma'));
  const teachers = buildTeachers([
    [{ room: 'CR-4', day: 1, start: '09:00', end: '09:50', teacher: 'Dr. A. K. Sharma' }, { room: 'G-1', day: 1, start: '11:00', end: '11:50', teacher: 'Dr. A. K. Sharma' }],
    [{ room: 'CR-4', day: 1, start: '09:00', end: '09:50', teacher: 'A K Sharma' }, { room: 'LT-1', day: 2, start: '10:00', end: '10:50', teacher: 'Prof. Neha Gupta' }],
  ]);
  assert.equal(teachers.length, 2);
  const sharma = searchTeachers(teachers, 'sharma')[0];
  assert.equal(sharma.slots.length, 2);
  assert.deepEqual(searchTeachers(teachers, 'neha').map(t => t.name), ['Prof. Neha Gupta']);
  assert.equal(searchTeachers(teachers, 'x').length, 0);

  const at920 = teacherAt(sharma, 1, 9 * 60 + 20);
  assert.equal(at920.now.room, 'CR-4');
  assert.equal(at920.next.room, 'G-1');
  const at1000 = teacherAt(sharma, 1, 10 * 60);
  assert.equal(at1000.now, null);
  assert.equal(at1000.next.room, 'G-1');
});

test('a shared timetable carries the teacher but never the subject', () => {
  const [slot] = roomsFromTimetable([{ day: 1, start: '09:00', end: '09:50', subject: 'DBMS', teacher: '  Dr  Rao ', room: 'CR-4' }]);
  assert.deepEqual(slot, { room: 'CR-4', day: 1, start: '09:00', end: '09:50', teacher: 'Dr Rao' });
});

test('free periods between my classes get rooms near the next class', async () => {
  const { freePeriods, roomsForPeriod } = await import('../lib/rooms/free-rooms.mjs');
  const mine = [
    { day: 1, start: '09:00', end: '09:50', room: 'CR-4', subject: 'DSA' },
    { day: 1, start: '11:00', end: '11:50', room: 'G-1', subject: 'Maths' },
    { day: 1, start: '12:00', end: '12:50', room: 'G-2', subject: 'Physics' },
    { day: 2, start: '09:00', end: '09:50', room: 'CR-4', subject: 'DSA' },
  ];
  const periods = freePeriods(mine, 1);
  assert.deepEqual(periods, [{ start: 590, end: 660, before: 'DSA', after: 'Maths', near: 'G-1' }]);
  const rooms = [
    { room: 'CR-7', busy: [] },
    { room: 'G-3', busy: [] },
    { room: 'G-5', busy: [{ day: 1, start: 600, end: 650, reports: 1 }] },
  ];
  const picks = roomsForPeriod(rooms, 1, periods[0]);
  assert.deepEqual(picks.map(r => [r.room, r.sameBlock]), [['G-3', true], ['CR-7', false]]);
});
