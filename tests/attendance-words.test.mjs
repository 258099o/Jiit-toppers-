import test from 'node:test';
import assert from 'node:assert/strict';
import { attendanceOverview, shownPercent, standing } from '../lib/attendance/words.mjs';

test('each standing says what to do', () => {
  assert.match(standing({ held: 20, attended: 14 }, 75).advice, /next 4 classes in a row to reach 75%/);
  assert.equal(standing({ held: 20, attended: 15 }, 75).status, 'limit');
  assert.match(standing({ held: 21, attended: 17 }, 75).advice, /miss 1 class and stay/);
  assert.match(standing({ held: 10, attended: 9 }, 100).advice, /no longer be reached/);
  assert.equal(standing({ held: 0, attended: 0 }), null);
});

test('following the advice reaches the target, and one class fewer does not', () => {
  for (const [held, attended] of [[20, 14], [33, 20], [7, 2], [50, 37]]) {
    const { mustAttend } = standing({ held, attended }, 75);
    assert.ok((attended + mustAttend) / (held + mustAttend) >= 0.75);
    assert.ok((attended + mustAttend - 1) / (held + mustAttend - 1) < 0.75);
  }
});

test('a percentage just under the target is not rounded up to it', () => {
  assert.equal(shownPercent(74.96), '74.9%');
  assert.equal(shownPercent(75), '75.0%');
});

test('the overview puts trouble first and uses each subject’s own target', () => {
  const view = attendanceOverview([{ name: 'A', held: 20, attended: 19 }, { name: 'B', held: 20, attended: 13, target: 60 }, { name: 'C', held: 20, attended: 13 }, { name: 'D', held: 0, attended: 0 }], 75);
  assert.deepEqual(view.rows.map(row => row.name), ['C', 'B', 'A']);
  assert.equal(view.summary, '1 subject below target.');
  assert.equal(view.held, 60);
  assert.equal(attendanceOverview([]).summary, 'No classes counted yet.');
});
