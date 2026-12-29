import test from 'node:test';
import assert from 'node:assert/strict';
import { classesOn, currentChanges, isChangeList, normaliseChange, saveChange, weekFrom, weekdayOf } from '../lib/calendar/class-changes.mjs';
import { nowAndNext } from '../lib/timetable/timetable.mjs';

const slot = (id, day, start, end, subject, room = 'G1') => ({ id, day, start, end, subject, code: '', kind: 'lecture', room, teacher: 'A. Rao' });
const slots = [slot('a', 1, '09:00', '09:50', 'DSA'), slot('b', 1, '10:00', '10:50', 'DBMS'), slot('c', 2, '09:00', '09:50', 'OS')];
const MON = '2027-01-04';
const make = input => { const result = normaliseChange(input, slots); assert.equal(result.ok, true, result.reason); return result.change; };

test('a cancelled class stays in the list for its date only', () => {
  const changes = [make({ id: 'x', kind: 'cancelled', date: MON, slotId: 'a' })];
  assert.deepEqual(classesOn(slots, changes, MON).map(s => [s.id, s.change]), [['a', 'cancelled'], ['b', undefined]]);
  assert.deepEqual(classesOn(slots, changes, '2027-01-11').map(s => s.change), [undefined, undefined]);
  assert.deepEqual(weekFrom(slots, changes, MON).map(s => s.id), ['b', 'c']);
});

test('now and next follow a moved class and an extra one', () => {
  const changes = [make({ id: 'x', kind: 'changed', date: MON, slotId: 'a', start: '12:00', end: '12:50', room: 'LT2' }), make({ id: 'y', kind: 'extra', date: MON, start: '08:00', end: '08:50', subject: 'Maths', room: '' })];
  const week = weekFrom(slots, changes, MON);
  assert.equal(nowAndNext(week, new Date(2027, 0, 4, 7, 0)).next.slot.subject, 'Maths');
  const { current } = nowAndNext(week, new Date(2027, 0, 4, 12, 10));
  assert.deepEqual([current.id, current.room, current.teacher], ['a', 'LT2', 'A. Rao']);
});

test('each mistake names its field', () => {
  const field = input => normaliseChange(input, slots).field;
  assert.equal(field({ kind: 'moved', date: MON }), 'kind');
  assert.equal(field({ kind: 'cancelled', date: '2027-02-30', slotId: 'a' }), 'date');
  assert.equal(field({ kind: 'cancelled', date: MON, slotId: 'c' }), 'slotId');
  assert.equal(field({ kind: 'changed', date: MON, slotId: 'a', start: '09:00', end: '09:50', room: 'G1' }), 'room');
  assert.equal(field({ kind: 'extra', date: MON, start: '10:00', end: '09:00', subject: 'X' }), 'end');
  assert.equal(field({ kind: 'extra', date: MON, start: '10:00', end: '11:00', subject: ' ' }), 'subject');
});

test('a newer change replaces the older one and past ones are dropped', () => {
  let list = [{ id: 'old', kind: 'cancelled', date: '2026-12-28', slotId: 'a' }, make({ id: 'x', kind: 'cancelled', date: MON, slotId: 'a' })];
  list = saveChange(list, make({ id: 'z', kind: 'changed', date: MON, slotId: 'a', start: '09:00', end: '09:50', room: 'G9' }), '2027-01-01');
  assert.deepEqual(list.map(c => c.id), ['z']);
  assert.deepEqual(currentChanges(list, '2027-01-05'), []);
  assert.equal(isChangeList(list), true);
  assert.equal(isChangeList([{ id: 'q', kind: 'changed', date: MON, slotId: 'a' }]), false);
  assert.equal(weekdayOf('2027-01-03'), 7);
});
