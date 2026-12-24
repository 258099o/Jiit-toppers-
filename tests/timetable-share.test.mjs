import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeTimetable, encodeTimetable } from '../lib/timetable/share.mjs';
import { normaliseSlot } from '../lib/timetable/timetable.mjs';

let n = 0;
const id = () => `s${(n += 1)}`;
const slot = (input) => normaliseSlot({ id: id(), ...input }).slot;

test('a timetable survives the round trip through a link', () => {
  const slots = [
    slot({ day: 1, start: '09:00', end: '09:50', subject: 'Data Structures', code: '15B11CI311', kind: 'lecture', room: 'G7', teacher: 'Dr. Rao' }),
    slot({ day: 3, start: '14:00', end: '15:50', subject: 'DS Lab — trees', code: '', kind: 'lab', room: 'CL-2', teacher: '' }),
  ];
  const packed = encodeTimetable(slots);
  assert.match(packed, /^[A-Za-z0-9_-]+$/);
  const back = decodeTimetable(packed, id);
  assert.deepEqual(back.map(({ id: _, ...rest }) => rest), slots.map(({ id: _, ...rest }) => rest));
});

test('damaged or empty links give null', () => {
  assert.equal(decodeTimetable('not-a-timetable', id), null);
  assert.equal(decodeTimetable(encodeTimetable([]), id), null);
});
