import test from 'node:test';
import assert from 'node:assert/strict';
import { describeAction } from '../lib/admin/activity.mjs';
import { getRuntimeStats, recordCacheRead, recordFailure, recordQuery, routeOf } from '../lib/observability/telemetry.mjs';

test('routes are grouped whatever id they carry', () => {
  assert.equal(routeOf('/api/admin/people/cmb1x2y3z0000abcd1234efgh'), '/api/admin/people/[id]');
  assert.equal(routeOf('/api/careers/applications/42'), '/api/careers/applications/[id]');
  assert.equal(routeOf('/api/settings/preferences'), '/api/settings/preferences');
  assert.equal(routeOf('/api/admin/content/announcements'), '/api/admin/content/announcements');
});

test('cache, database and failure numbers add up', () => {
  const before = getRuntimeStats();
  assert.equal(before.cache.hitPercent, null);
  [true, true, true, false].forEach(recordCacheRead);
  assert.deepEqual([5, 10, 20].map(recordQuery), [false, false, false]);
  assert.equal(recordQuery(900), true);
  assert.equal(recordQuery(Number.NaN), false);
  recordFailure();
  const after = getRuntimeStats();
  assert.deepEqual(after.cache, { reads: 4, hitPercent: 75 });
  assert.equal(after.database.count, 4);
  assert.equal(after.database.slow, 1);
  assert.equal(after.database.p95Ms, 900);
  assert.equal(after.failures, before.failures + 1);
});

test('the activity log reads as sentences', () => {
  assert.equal(describeAction({ action: 'ROLE_CHANGED', entityType: 'user', metadata: { from: 'STUDENT', to: 'CONTRIBUTOR' } }), 'changed a role from student to contributor');
  assert.equal(describeAction({ action: 'CONTENT_CREATED', entityType: 'exams' }), 'published an exam');
  assert.equal(describeAction({ action: 'CONTENT_HIDDEN', entityType: 'discussion' }), 'hid a community post');
  assert.equal(describeAction({ action: 'HACKATHON_ADMIN_APPROVE', entityType: 'Hackathon' }), 'approved a hackathon');
  assert.equal(describeAction({ action: 'SOMETHING_NEW', entityType: 'x' }), 'something new');
});
