import assert from 'node:assert/strict';

const baseUrl = (process.env.SMOKE_BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const timeout = AbortSignal.timeout(10_000);

async function request(path, init = {}) {
  return fetch(new URL(path, baseUrl), { ...init, signal: timeout, redirect: 'manual' });
}

const home = await request('/');
assert.equal(home.status, 200, 'homepage should render successfully');
assert.match(home.headers.get('content-type') || '', /text\/html/i, 'homepage should return HTML');
const html = await home.text();
assert.match(html, /JIIT Toppers/i, 'homepage should contain the product title');

const health = await request('/api/health');
assert.equal(health.headers.get('cache-control'), 'no-store', 'health responses must not be cached');
const healthBody = await health.json();
assert.equal(healthBody.services?.database, 'connected', 'health check must reach the disposable PostgreSQL database');
assert.ok([200, 503].includes(health.status), 'health should be healthy or explicitly degraded');
if (health.status === 503) {
  assert.equal(healthBody.status, 'degraded');
  assert.ok(['not_configured', 'configured_unverified'].includes(healthBody.services?.auth));
}

const resources = await request('/api/resources');
assert.equal(resources.status, 503, 'unauthenticated resource reads should fail closed when auth is not configured');
assert.equal((await resources.json()).error, 'AUTH_NOT_CONFIGURED');

const crossOriginPost = await request('/api/resources', {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: 'https://attacker.invalid' },
  body: JSON.stringify({}),
});
assert.equal(crossOriginPost.status, 403, 'cross-origin resource submissions must be rejected before auth or persistence');
assert.equal((await crossOriginPost.json()).error, 'ORIGIN_NOT_ALLOWED');

const robots = await request('/robots.txt');
assert.equal(robots.status, 200, 'robots.txt should be served');

console.log('HTTP smoke checks passed: homepage, database health, unauthenticated API fail-closed, CSRF origin guard, robots.txt.');
