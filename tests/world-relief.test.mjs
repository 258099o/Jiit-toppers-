import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeShapes } from '../lib/world/merge.mjs';
import { crowd, fineGround, LOCH, lochAt, slopesFrom } from '../lib/world/relief.mjs';

const picture = (size, height) => {
  const rgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) rgba[(y * size + x) * 4 + 3] = height(x, y);
  return rgba;
};

test('a level picture has a level normal map', () => {
  assert.ok(slopesFrom(picture(8, () => 90), 8).every(v => v === 128));
});

test('a ridge leans away from its top on both sides, and the picture wraps round', () => {
  const slopes = slopesFrom(picture(8, x => (x === 0 ? 60 : 0)), 8);
  const u = x => slopes[x * 2];
  assert.ok(u(1) > 128 && u(7) < 128);
  assert.equal(u(1) - 128, 128 - u(7));
  assert.equal(u(0), 128);
  assert.equal(slopes[3], 128, 'nothing changes along v');
  const across = slopesFrom(picture(8, (x, y) => (y === 0 ? 60 : 0)), 8);
  assert.ok(across[8 * 2 + 1] > 128 && across[7 * 8 * 2 + 1] < 128);
});

test('the ground lines crowd to the middle and still reach the edges', () => {
  assert.equal(crowd(1), 1);
  assert.equal(crowd(-1), -1);
  assert.equal(crowd(0), 0);
  assert.ok(crowd(0.1) < 0.03);
  for (let u = -1; u < 1; u += 0.05) assert.ok(crowd(u + 0.05) > crowd(u));
});

test('the road and the squares stay level, and hummocks in the town never reach a doorstep', () => {
  for (const [x, z] of [[6, 60], [6, 130], [-34, 52], [-24, 52], [36, 54], [48, 54]]) assert.equal(fineGround(x, z, 0, 0), 0, `${x}, ${z}`);
  for (let x = -170; x <= 170; x += 7) for (let z = -80; z <= 190; z += 7) {
    const y = fineGround(x, z, 0, 0);
    if (Math.hypot(x, z - 30) < 190) assert.ok(y >= 0 && y <= 0.25, `${x}, ${z}: ${y}`);
  }
});

test('the loch lies in a hollow with dry banks all round, clear of the town', () => {
  assert.ok(fineGround(LOCH.x, LOCH.z, 5, 0) < LOCH.level - 3);
  for (let a = 0; a < 6.28; a += 0.05) {
    // The water's own edge, which must be under the ground.
    const x = LOCH.x + Math.cos(a) * LOCH.rx * 1.35;
    const z = LOCH.z + Math.sin(a) * LOCH.rz * 1.35;
    assert.ok(fineGround(x, z, -9, 0) > LOCH.level + 0.5, `${a}`);
    assert.ok(lochAt(x, z) > 1);
    assert.ok(Math.hypot(x, z - 40) > 200);
  }
});

const triangle = { position: [0, 0, 0, 1, 0, 0, 0, 1, 0], normal: [0, 0, 1, 0, 0, 1, 0, 0, 1] };
const place = (sx, sy, sz, x = 0, y = 0, z = 0) => [sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, x, y, z, 1];

test('joined shapes stand where they stood, with or without an index', () => {
  const { position, normal, index } = mergeShapes([
    { ...triangle, index: null, matrix: place(2, 1, 1, 5, 0, 0) },
    { ...triangle, index: [2, 1, 0], matrix: place(1, 1, 1, 0, 0, 7) },
  ]);
  assert.deepEqual([...position], [5, 0, 0, 7, 0, 0, 5, 1, 0, 0, 0, 7, 1, 0, 7, 0, 1, 7]);
  assert.deepEqual([...index], [0, 1, 2, 5, 4, 3]);
  assert.deepEqual([...normal.slice(0, 3)], [0, 0, 1]);
});

test('normals stay square to a stretched slope', () => {
  const r = Math.SQRT1_2;
  const { normal } = mergeShapes([{ position: [0, 0, 0, 1, -1, 0, 0, 0, 1], normal: [r, r, 0, r, r, 0, r, r, 0], index: null, matrix: place(4, 1, 1) }]);
  // The slope now runs along (4, -1, 0).
  assert.ok(Math.abs(normal[0] * 4 - normal[1]) < 1e-6 && normal[1] > 0);
});

test('a mirrored shape is not turned inside out', () => {
  const { position: p, normal, index } = mergeShapes([{ ...triangle, index: null, matrix: place(1, -1, 1) }]);
  const at = i => [p[index[i] * 3], p[index[i] * 3 + 1]];
  const [a, b, c] = [at(0), at(1), at(2)];
  const facing = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  assert.ok(facing > 0 && normal[2] > 0);
});

test('many points get an index wide enough to reach them', () => {
  const count = 65538;
  const big = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3), index: null, matrix: place(1, 1, 1) };
  assert.ok(mergeShapes([big]).index instanceof Uint32Array);
});
