import test from 'node:test';
import assert from 'node:assert/strict';
import { fixedWindowCount } from '../lib/server/fixed-window-result.mjs';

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
