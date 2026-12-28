import assert from 'node:assert/strict';
import test from 'node:test';
import { createPace } from '../lib/world/pace.mjs';

/** Runs frames and says after how many the fort gave up (0 = never). */
function run(frames, { gap, cost }) {
  const pace = createPace();
  let now = 1000;
  for (let i = 1; i <= frames; i += 1) {
    if (pace.tooSlow(now)) return i;
    pace.drew(typeof cost === 'function' ? cost(i) : cost);
    now += typeof gap === 'function' ? gap(i) : gap;
  }
  return 0;
}

test('a smooth device keeps the moving fort', () => {
  assert.equal(run(5000, { gap: 16.7, cost: 4 }), 0);
});

test('a slow processor or a slow graphics chip gets a still picture within a second or so', () => {
  assert.ok(run(100, { gap: 20, cost: 25 }) <= 20);
  assert.ok(run(100, { gap: 50, cost: 2 }) <= 20);
});

test('a short stutter and a pause in the background are forgiven', () => {
  assert.equal(run(3000, { gap: i => (i % 60 < 6 ? 60 : 16.7), cost: 4 }), 0);
  assert.equal(run(200, { gap: 5000, cost: 4 }), 0);
});
