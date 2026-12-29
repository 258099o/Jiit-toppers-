import assert from 'node:assert/strict';
import test from 'node:test';
import { publicHealth } from '../lib/observability/health.mjs';

const working = { database: 'connected', schema: 'ready', auth: 'configured_unverified', cache: 'memory' };

test('the public answer is the overall and per-service status, and nothing else', () => {
  assert.deepEqual(publicHealth(working), { status: 'ok', services: working });
  const leaky = publicHealth({ ...working, telemetry: { p95Ms: 3 }, host: 'db.internal', cache: 'ECONNREFUSED 10.0.0.4:6379' });
  assert.deepEqual(Object.keys(leaky), ['status', 'services']);
  assert.deepEqual(leaky.services, { ...working, cache: 'unknown' });
  assert.equal(leaky.status, 'degraded');
});

test('any service that does not work makes the site degraded', () => {
  for (const [name, value] of [['database', 'unavailable'], ['schema', 'migration_required'], ['schema', 'unknown'], ['auth', 'not_configured'], ['cache', 'unavailable']]) {
    assert.equal(publicHealth({ ...working, [name]: value }).status, 'degraded', `${name} ${value}`);
  }
  assert.deepEqual(publicHealth({ database: 'not_configured', auth: 'not_configured', cache: 'memory' }), { status: 'degraded', services: { database: 'not_configured', auth: 'not_configured', cache: 'memory' } });
  assert.equal(publicHealth({ ...working, cache: 'connected' }).status, 'ok');
});
