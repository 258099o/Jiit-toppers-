import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseSlot } from '../lib/timetable/timetable.mjs';
import { freeFor, roomsAt, searchTeachers } from '../lib/rooms/free-rooms.mjs';
import {
  EVEN_2027_BATCH_GROUPS,
  EVEN_2027_BATCHES,
  EVEN_2027_META,
  officialBatchSummary,
  officialBatchTimetable,
  officialCampusRooms,
  searchEven2027Batches,
} from '../lib/timetable/even-2027.mjs';

test('even 2027 dataset exposes all 49 official B.Tech II Sem batches and valid slots', () => {
  assert.equal(EVEN_2027_META.campus, '62');
  assert.equal(EVEN_2027_META.semester, 2);
  assert.equal(EVEN_2027_BATCHES.length, 49);
  assert.deepEqual(EVEN_2027_BATCH_GROUPS.map(g => g.group), ['A', 'B', 'C', 'D', 'G', 'H']);

  for (const batch of EVEN_2027_BATCHES) {
    const slots = officialBatchTimetable(batch);
    assert.ok(slots && slots.length >= 10, `expected non-empty schedule for ${batch}`);
    for (const slot of slots) {
      const check = normaliseSlot(slot);
      assert.equal(check.ok, true, `invalid slot in ${batch}: ${JSON.stringify(slot)}`);
    }
  }
});

test('handles lowercase/dashed batch queries, merged labs, and special Excel cells cleanly', () => {
  const b1 = officialBatchTimetable('b-1');
  assert.ok(b1 && b1.length > 0);
  const csLab = b1.find(s => s.code === '24B15CS121' && s.kind === 'lab');
  assert.ok(csLab, 'expected 2-hour merged CS lab for B1');
  assert.equal(csLab.end.slice(0, 2) !== csLab.start.slice(0, 2), true);

  // D147 sheet quirk: LC1,C2,C3(PH212)-/G9SDC -> room G9, Dr. Sandeep Chokker
  const c1 = officialBatchTimetable('C1');
  assert.ok(c1);
  const friPh212 = c1.find(s => s.day === 5 && s.start === '11:00' && s.code === '15B11PH212');
  assert.ok(friPh212);
  assert.equal(friPh212.room, 'G9');
  assert.equal(friPh212.teacher, 'Dr. Sandeep Chokker');

  const summary = officialBatchSummary('A17');
  assert.ok(summary);
  assert.equal(summary.group, 'A');
  assert.ok(summary.subjects.includes('Mathematics-2'));
  assert.equal(officialBatchTimetable('Z99'), null);
});

test('builds complete Sector 62 room occupancy and faculty directory for /rooms', () => {
  const sec62 = officialCampusRooms('62');
  assert.equal(sec62.rooms.length, 63);
  assert.ok(sec62.teachers.length >= 140, `expected >= 140 faculty entries, got ${sec62.teachers.length}`);

  const sec128 = officialCampusRooms('128');
  assert.ok(sec128.rooms.length >= 25, `expected >= 25 Sector 128 rooms, got ${sec128.rooms.length}`);
  assert.ok(sec128.teachers.length >= 50, `expected >= 50 Sector 128 faculty, got ${sec128.teachers.length}`);
  const f10 = officialBatchTimetable('F10', '128');
  assert.ok(f10 && f10.length >= 10, 'expected non-empty Sector 128 schedule for F10');
  for (const slot of f10) {
    assert.equal(normaliseSlot(slot).ok, true, `invalid slot in F10: ${JSON.stringify(slot)}`);
  }

  // Monday 09:30 should have multiple busy rooms and multiple free rooms
  const atNineThirty = roomsAt(sec62.rooms, 1, 9 * 60 + 30);
  assert.ok(atNineThirty.some(r => !r.free));
  assert.ok(freeFor(sec62.rooms, 1, 12 * 60 + 15, 45).length > 0);

  // Faculty lookup finds expanded multi-teacher entries individually
  assert.ok(searchTeachers(sec62.teachers, 'Sandeep Chokker').length > 0);
  assert.ok(searchTeachers(sec62.teachers, 'Sonam Chawla').length > 0);

  // Cross-batch search groups matching meetings across batches
  const hits = searchEven2027Batches('PH212');
  assert.ok(hits.length > 0);
  assert.ok(hits.some(h => h.room === 'G9' && h.batches.includes('C1')));
  assert.deepEqual(searchEven2027Batches('a'), []);
});
