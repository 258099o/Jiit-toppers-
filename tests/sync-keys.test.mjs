import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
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
  for (const key of ['jiit-toppers:timetable:v1', 'jiit-toppers:master-timetable-page:v1', 'jiit-toppers:previous-timetable:v1', 'jiit-toppers:timetable-history:v1', 'jiit-toppers:exam-events:v1', 'jiit-toppers:study-tasks:v1', 'jiit-toppers:pyq-study-vault:v1']) {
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

/** Saved in the browser on purpose: each belongs to this device or this tab, not to the student. */
const DEVICE_ONLY = [
  // The JIIT portal sign-in never leaves the browser; what it brings in is synced as jiit-record.
  'jiit-toppers:portal-session:v1', 'jiit-toppers:portal-attendance:v1', 'jiit-toppers:portal-on-device:v1',
  'jiit-toppers:portal-stay-connected:v1', 'jiit-toppers:portal-sync-at:v1',
  // Notifications are allowed per browser.
  'jiit-toppers:reminders:v1', 'jiit-toppers:reminders-sent:v1',
  // What this device last sent to the server.
  'jiit-toppers:rooms-shared-hash:v1', 'jiit-toppers:autofill-sent:v1',
  // Official timetable preset batch & semester picked in this browser.
  'jiit-toppers:official-batch:v1', 'jiit-toppers:official-semester:v1',
  // Timetable Customize view toggles (show code, show teacher, compact mode).
  'jiit-toppers:timetable-prefs:v1',
];

test('everything a tool saves is synced, or listed here as staying on the device', () => {
  const root = new URL('../', import.meta.url);
  const used = new Set();
  for (const folder of ['app', 'components', 'lib']) {
    for (const file of readdirSync(new URL(`${folder}/`, root), { recursive: true })) {
      if (!/\.(ts|tsx|mjs)$/.test(file) || /sync[\\/]keys\.mjs$/.test(file)) continue;
      const code = readFileSync(new URL(`${folder}/${file.replaceAll('\\', '/').split('/').map(encodeURIComponent).join('/')}`, root), 'utf8');
      for (const [, key] of code.matchAll(/['"`](jiit-toppers:[a-z-]+:v\d+|jiit_hackathon_\w+_v\d+)['"`]/g)) used.add(key);
    }
  }
  const unlisted = [...used].filter(key => !SYNC_KEYS.includes(key) && !DEVICE_ONLY.includes(key));
  assert.deepEqual(unlisted, [], 'saved but never synced');
  const misnamed = SYNC_KEYS.filter(key => /:v\d+$/.test(key) && !used.has(key));
  assert.deepEqual(misnamed, [], 'synced under a name no tool uses');
});
