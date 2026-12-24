import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classroomIcs, classroomTasks, istDay } from '../lib/classroom/planner.mjs';

const work = [
  { id: 'a1', course: 'DBMS', title: 'ER diagram, part 1', due: '2026-12-24T18:29:00.000Z', link: 'https://classroom.google.com/c/1/a/a1', type: 'ASSIGNMENT', state: 'open' },
  { id: 'b2', course: 'OS', title: 'Lab 4', due: '2026-12-20T10:00:00.000Z', link: 'https://classroom.google.com/c/2/a/b2', type: 'ASSIGNMENT', state: 'missing' },
  { id: 'c3', course: 'OS', title: 'Reading', due: null, link: 'https://classroom.google.com/c/2/a/c3', type: 'MATERIAL', state: 'open' },
  { id: 'd4', course: 'DBMS', title: 'Quiz', due: '2026-12-10T10:00:00.000Z', link: 'https://classroom.google.com/c/1/a/d4', type: 'ASSIGNMENT', state: 'done' },
];

test('the due day is the day in India, not in UTC', () => {
  // 18:29 UTC on the 24th is 23:59 IST on the 24th; 18:30 UTC is already the 25th in India.
  assert.equal(istDay('2026-12-24T18:29:00.000Z'), '2026-12-24');
  assert.equal(istDay('2026-12-24T18:30:00.000Z'), '2026-12-25');
  assert.equal(istDay(null), '');
});

test('work still to do becomes study tasks once, never turned-in work', () => {
  const now = new Date('2026-12-23T00:00:00Z');
  const first = classroomTasks(work, [], now);
  assert.deepEqual(first.map(t => t.id), ['classroom:a1', 'classroom:b2', 'classroom:c3']);
  assert.equal(first[0].title, 'ER diagram, part 1 · DBMS');
  assert.equal(first[0].dueDate, '2026-12-24');
  assert.equal(first[2].dueDate, '');
  assert.ok(first.every(t => t.completed === false));
  assert.deepEqual(classroomTasks(work, first, now), []);
});

test('the calendar file has one event per dated assignment still to do', () => {
  const ics = classroomIcs(work, new Date('2026-12-23T00:00:00Z'));
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 2);
  assert.match(ics, /DTEND:20261224T182900Z/);
  assert.match(ics, /SUMMARY:Due: ER diagram\\, part 1/);
  assert.match(ics, /TRIGGER:-P1D/);
  assert.doesNotMatch(ics, /Quiz|Reading/);
  assert.ok(ics.split('\r\n').every(line => line.length <= 75));
});
