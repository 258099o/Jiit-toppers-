import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseSlot } from '../lib/timetable/timetable.mjs';
import { freeFor, roomsAt, searchTeachers } from '../lib/rooms/free-rooms.mjs';
import {
  EVEN_2027_BATCH_GROUPS,
  EVEN_2027_BATCHES,
  EVEN_2027_META,
  EVEN_2027_SEMESTERS,
  officialBatches,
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

test('supports Sem 2, 4, 6, and 8 for both Sector 62 and Sector 128', () => {
  assert.deepEqual(EVEN_2027_SEMESTERS, [2, 4, 6, 8]);
  assert.equal(officialBatches('62', 4).length, 35);
  assert.equal(officialBatches('62', 6).length, 32);
  assert.equal(officialBatches('62', 8).length, 2);
  assert.equal(officialBatches('128', 2).length, 32);
  assert.equal(officialBatches('128', 4).length, 28);
  assert.equal(officialBatches('128', 6).length, 22);
  assert.equal(officialBatches('128', 8).length, 11);

  for (const campus of ['62', '128']) {
    for (const sem of EVEN_2027_SEMESTERS) {
      for (const batch of officialBatches(campus, sem)) {
        const slots = officialBatchTimetable(batch, campus, sem);
        assert.ok(slots && slots.length >= 1, `expected schedule for ${campus} Sem ${sem} ${batch}`);
        for (const slot of slots) {
          const check = normaliseSlot(slot);
          assert.equal(check.ok, true, `invalid slot in ${campus} S${sem} ${batch}: ${JSON.stringify(slot)}`);
        }
      }
    }
  }

  // Spot-check Sector 128 Sem 6 F10 matches official compilation PDF
  const f10s6 = officialBatchTimetable('F10', '128', 6);
  assert.ok(f10s6 && f10s6.some(s => s.code === '24B11CS321' && s.room === '138'));
  const summary = officialBatchSummary('F10', '128', 6);
  assert.equal(summary?.campus, '128');
  assert.equal(summary?.semester, 6);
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

test('builds complete Sector 62 and Sector 128 room occupancy and faculty directory for /rooms', () => {
  const sec62 = officialCampusRooms('62');
  assert.ok(sec62.rooms.length >= 63, `expected >= 63 Sector 62 rooms, got ${sec62.rooms.length}`);
  assert.ok(sec62.teachers.length >= 140, `expected >= 140 faculty entries, got ${sec62.teachers.length}`);

  const sec128 = officialCampusRooms('128');
  assert.ok(sec128.rooms.length >= 25, `expected >= 25 Sector 128 rooms, got ${sec128.rooms.length}`);
  assert.ok(sec128.teachers.length >= 50, `expected >= 50 Sector 128 faculty, got ${sec128.teachers.length}`);

  // Monday 09:30 should have multiple busy rooms and multiple free rooms
  const atNineThirty = roomsAt(sec62.rooms, 1, 9 * 60 + 30);
  assert.ok(atNineThirty.some(r => !r.free));
  assert.ok(freeFor(sec62.rooms, 1, 12 * 60 + 15, 45).length > 0);

  // Faculty lookup finds expanded multi-teacher entries individually
  assert.ok(searchTeachers(sec62.teachers, 'Sandeep Chokker').length > 0);
  assert.ok(searchTeachers(sec62.teachers, 'Sonam Chawla').length > 0);

  // Cross-batch search groups matching meetings across batches & semesters
  const hits = searchEven2027Batches('PH212');
  assert.ok(hits.length > 0);
  assert.ok(hits.some(h => h.room === 'G9' && h.batches.some(b => b.startsWith('C1'))));
  assert.deepEqual(searchEven2027Batches('a'), []);
});
