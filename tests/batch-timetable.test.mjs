import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanBatch, pickBatchTimetable, sharedSlots, termStart } from '../lib/timetable/batch.mjs';

const slot = (subject, extra = {}) => ({ id: 'mine', day: 1, start: '10:00', end: '10:50', subject, kind: 'lecture', room: 'G1', teacher: 'Dr. A', code: '15B11CI311', ...extra });

test('a batch is a letter or two and a number, however it is typed', () => {
  assert.deepEqual(['b7', ' B-7 ', 'a 15', 'MC2', 'F11'].map(cleanBatch), ['B7', 'B7', 'A15', 'MC2', 'F11']);
  for (const bad of ['', null, 'B', '7', 'B1234', 'ABCD1', '<b>1']) assert.equal(cleanBatch(bad), null, String(bad));
});

test('what is shared is only valid classes, once each, without the student’s own ids', () => {
  const out = sharedSlots([slot('Physics', { start: '12:00', end: '12:50' }), slot('Maths'), slot('Maths'), { day: 9 }, null]);
  assert.deepEqual(out.map(item => item.subject), ['Maths', 'Physics']);
  assert.ok(out.every(item => !('id' in item)));
  assert.deepEqual(sharedSlots('nonsense'), []);
});

test('only this term’s timetables count', () => {
  const start = iso => termStart(new Date(iso)).toISOString().slice(0, 10);
  assert.equal(start('2026-12-29T00:00:00Z'), '2026-12-15');
  assert.equal(start('2027-03-01T00:00:00Z'), '2026-12-15');
  assert.equal(start('2027-06-20T00:00:00Z'), '2027-06-15');
  assert.equal(start('2027-12-01T00:00:00Z'), '2027-06-15');
});

test('the copy most classmates agree on wins, then the newest', () => {
  const right = [slot('Maths')];
  const joke = [slot('Nap time')];
  const pick = pickBatchTimetable([
    { slots: right, updatedAt: new Date('2027-01-05') },
    { slots: joke, updatedAt: new Date('2027-01-09') },
    { slots: [slot('MATHS', { room: 'G2' })], updatedAt: new Date('2027-01-07') },
  ]);
  assert.equal(pick.students, 2);
  assert.equal(pick.slots[0].room, 'G2', 'the newest details of the winning copy are used');
  assert.equal(pickBatchTimetable([{ slots: right, updatedAt: new Date('2027-01-05') }, { slots: joke, updatedAt: new Date('2027-01-09') }]).slots[0].subject, 'Nap time');
  assert.equal(pickBatchTimetable([{ slots: [], updatedAt: new Date() }]), null);
});
