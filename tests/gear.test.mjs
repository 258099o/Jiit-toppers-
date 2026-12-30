import test from 'node:test';
import assert from 'node:assert/strict';
import { gearPath, holePath, rollDegrees, springStep } from '../lib/ui/gear.mjs';

const corners = path => path.slice(1, -1).split('L').map(p => p.split(' ').map(Number));

test('a gear has four corners a tooth, all between the foot and the tip', () => {
  const points = corners(gearPath(12, 48, 40));
  assert.equal(points.length, 48);
  for (const [x, y] of points) {
    const r = Math.hypot(x, y);
    assert.ok(r > 39.98 && r < 48.02, `radius ${r}`);
  }
});

test('the first tooth points along x, so meshing wheels can be lined up', () => {
  const [, tipA, tipB] = corners(gearPath(16, 50, 42));
  assert.equal(tipA[0], tipB[0]);
  assert.equal(tipA[1], -tipB[1]);
});

test('a hole is a closed circle around its own centre', () => {
  assert.equal(holePath(5, 10, 2), 'M5.00 2.00a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z');
});

test('a wheel turns once when it rolls its own circumference', () => {
  assert.ok(Math.abs(rollDegrees(2 * Math.PI * 24, 24) - 360) < 1e-9);
  assert.ok(rollDegrees(-10, 24) < 0);
});

test('the ring spring settles, overshoots only slightly, and survives a long gap', () => {
  let s = { offset: 1.2566, speed: 0 };
  let lowest = 0;
  for (let i = 0; i < 120; i += 1) { s = springStep(s.offset, s.speed, 1 / 60, 60, 11); lowest = Math.min(lowest, s.offset); }
  assert.ok(Math.abs(s.offset) < 0.004 && Math.abs(s.speed) < 0.02);
  assert.ok(lowest < 0 && lowest > -0.1);
  const late = springStep(1, 0, 5, 60, 11);
  assert.ok(late.offset > 0.8 && late.offset < 1);
});
