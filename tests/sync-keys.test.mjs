import test from 'node:test';
import assert from 'node:assert/strict';
import { SYNC_ITEMS, SYNC_KEYS, SYNC_MAX_VALUE } from '../lib/sync/keys.mjs';

test('synced keys are unique and fit the database column', () => {
  assert.equal(new Set(SYNC_KEYS).size, SYNC_KEYS.length);
  for (const key of SYNC_KEYS) assert.ok(key.length <= 80, key);
});

test('portal sessions and attendance never leave the browser', () => {
  for (const key of SYNC_KEYS) {
    assert.doesNotMatch(key, /portal-session|portal-attendance|token|password|secret/i, key);
  }
});

test('timetable, planners and trackers are synced and cleared on sign-out', () => {
  for (const key of ['jiit-toppers:timetable:v1', 'jiit-toppers:exam-events:v1', 'jiit-toppers:study-tasks:v1', 'jiit-toppers:pyq-study-vault:v1']) {
    const item = SYNC_ITEMS.find(entry => entry.key === key);
    assert.ok(item, key);
    assert.equal(item.personal, true);
  }
  assert.ok(SYNC_MAX_VALUE >= 100_000);
});

test('campus, room sharing, seen results and a running focus timer follow the account', () => {
  for (const key of ['jiit-toppers:rooms-campus:v1', 'jiit-toppers:rooms-share:v1', 'jiit-toppers:seen-results:v1', 'jt-focus-running']) {
    assert.ok(SYNC_ITEMS.find(entry => entry.key === key), key);
  }
});
