import assert from 'node:assert/strict';
import test from 'node:test';
import { WEATHER_LABEL, WEATHERS } from '../lib/world/sky.mjs';
import { horizonGlow, lookFor, mixLooks, shaftStrength, softBlur } from '../lib/world/surface.mjs';

test('snow lies only in live snow, never in a look the visitor can pick', () => {
  assert.equal(lookFor('snow').snow, 1);
  for (const weather of WEATHERS) assert.equal(lookFor(weather).snow, 0, weather);
});

test('every kind of weather has a complete look of its own; an unknown one counts as clear', () => {
  const keys = Object.keys(lookFor('clear'));
  const seen = new Set();
  for (const weather of Object.keys(WEATHER_LABEL)) {
    assert.deepEqual(Object.keys(lookFor(weather)), keys, weather);
    seen.add(lookFor(weather));
  }
  assert.equal(seen.size, Object.keys(WEATHER_LABEL).length);
  assert.equal(lookFor('frogs'), lookFor('clear'));
  assert.equal(lookFor('toString'), lookFor('clear'));
});

test('one weather turns into another bit by bit, ending exactly on it', () => {
  const [clear, storm] = [lookFor('clear'), lookFor('storm')];
  assert.deepEqual(mixLooks(clear, storm, 0), clear);
  const half = mixLooks(clear, storm, 0.5);
  assert.equal(half.rain, 0.5);
  assert.ok(half.tint[0] < clear.tint[0] && half.tint[0] > storm.tint[0]);
  assert.ok(Math.abs(mixLooks(clear, storm, 1).sun - storm.sun) < 1e-9);
});

test('sunrise and sunset colour the horizon only while the sun is near it', () => {
  assert.ok(horizonGlow(0) > 0.9);
  assert.equal(horizonGlow(40), 0);
  assert.equal(horizonGlow(-20), 0);
  assert.ok(horizonGlow(-5) > 0 && horizonGlow(-5) < horizonGlow(-1));
});

test('sun shafts need a low sun', () => {
  assert.ok(shaftStrength(12) > 0.9);
  assert.equal(shaftStrength(-5), 0);
  assert.equal(shaftStrength(70), 0);
});

test('the blur spreads shade evenly and leaves flat areas alone', () => {
  const flat = softBlur(new Uint8Array(256).fill(200), 16, 2);
  assert.ok(flat.every(v => v === 200));
  const dot = new Uint8Array(256);
  dot[8 * 16 + 8] = 255;
  softBlur(dot, 16, 2);
  assert.ok(dot[8 * 16 + 8] > 0 && dot[8 * 16 + 8] < 60);
  assert.equal(dot[8 * 16 + 6], dot[8 * 16 + 10]);
  assert.equal(dot[6 * 16 + 8], dot[8 * 16 + 6]);
  assert.equal(dot[0], 0);
});
