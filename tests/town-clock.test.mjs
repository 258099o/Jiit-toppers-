import { test } from 'node:test';
import assert from 'node:assert/strict';
import { istHour, lampShare, townActivity } from '../lib/world/town-clock.mjs';

test('the town sleeps at night and is busy by day', () => {
  assert.ok(townActivity(2) < 0.05);
  assert.ok(townActivity(11) > 0.85);
  assert.ok(townActivity(6) > townActivity(5) && townActivity(6) < townActivity(9));
  assert.ok(townActivity(23.5) < 0.1);
  for (let h = 0; h <= 24; h += 0.25) {
    const a = townActivity(h);
    assert.ok(a >= 0 && a <= 1, `activity at ${h}`);
  }
});

test('lamps go out as people go to bed', () => {
  assert.equal(lampShare(20), 1);
  assert.ok(lampShare(2) < 0.3);
  assert.ok(lampShare(23) < lampShare(21));
});

test('the hour follows India time', () => {
  // 2026-12-23T16:00:00Z is 21:30 in India.
  assert.equal(istHour(Date.parse('2026-12-23T16:00:00Z')), 21.5);
  assert.equal(istHour(Date.parse('2026-12-23T20:00:00Z')), 1.5);
});
