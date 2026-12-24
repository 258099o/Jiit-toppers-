import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyWork, leftoverSummary, sortWork } from '../lib/classroom/leftover.mjs';

const NOW = Date.UTC(2026, 11, 22, 10, 0);
const date = (ms) => { const d = new Date(ms); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }; };
const DAY = 864e5;
const work = (id, dueMs, extra = {}) => ({ id, title: id, alternateLink: `https://classroom.google.com/${id}`, ...(dueMs === null ? {} : { dueDate: date(dueMs) }), ...extra });

test('old work that was never turned in stays on the list as missing', () => {
  const items = classifyWork('DSA', [work('lab3', NOW - 40 * DAY)], [], NOW);
  assert.equal(items.length, 1);
  assert.equal(items[0].state, 'missing');
});

test('turned-in and returned work is done; old done work drops off', () => {
  const items = classifyWork('DSA', [work('a', NOW - 2 * DAY), work('b', NOW - 30 * DAY)], [{ courseWorkId: 'a', state: 'TURNED_IN' }, { courseWorkId: 'b', state: 'RETURNED' }], NOW);
  assert.deepEqual(items.map(i => [i.id, i.state]), [['a', 'done']]);
});

test('undated work is open while recent, and dropped when old', () => {
  const items = classifyWork('Maths', [
    work('recent', null, { creationTime: new Date(NOW - 5 * DAY).toISOString() }),
    work('ancient', null, { creationTime: new Date(NOW - 90 * DAY).toISOString() }),
  ], [], NOW);
  assert.deepEqual(items.map(i => [i.id, i.state, i.due]), [['recent', 'open', null]]);
});

test('sorting puts overdue first, undated last among open, then done', () => {
  const items = classifyWork('X', [work('later', NOW + 5 * DAY), work('undated', null), work('late', NOW - 3 * DAY), work('soon', NOW + 1 * DAY), work('done', NOW - DAY)], [{ courseWorkId: 'done', state: 'TURNED_IN' }], NOW);
  assert.deepEqual(sortWork(items).map(i => i.id), ['late', 'soon', 'later', 'undated', 'done']);
  assert.deepEqual(leftoverSummary(items, NOW), { left: 4, overdue: 1, dueSoon: 1, done: 1 });
});
