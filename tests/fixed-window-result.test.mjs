import test from 'node:test';
import assert from 'node:assert/strict';
import { fixedWindowCount, fixedWindowReset } from '../lib/server/fixed-window-result.mjs';

test('accepts an increment with a newly assigned expiry', () => {
  assert.equal(fixedWindowCount([{ result: 3 }, { result: 1 }]), 3);
});

test('accepts an increment when an existing expiry is preserved', () => {
  assert.equal(fixedWindowCount([{ result: 4 }, { result: 0 }]), 4);
});

test('rejects a counter if expiry failed or the pipeline response is malformed', () => {
  assert.equal(fixedWindowCount([{ result: 3 }, { error: 'ERR invalid expiry' }]), null);
  assert.equal(fixedWindowCount([{ result: 3 }]), null);
  assert.equal(fixedWindowCount([{ result: 0 }, { result: 1 }]), null);
  assert.equal(fixedWindowCount(null), null);
});

test('reads the time left, and assumes a whole window when Redis does not say', () => {
  assert.equal(fixedWindowReset([{ result: 3 }, { result: 0 }, { result: 12_000 }], 60_000), 12_000);
  for (const left of [-1, -2, 0, 90_000, undefined, 'x']) assert.equal(fixedWindowReset([{ result: 3 }, { result: 0 }, { result: left }], 60_000), 60_000);
});
