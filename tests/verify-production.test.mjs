import assert from 'node:assert/strict';
import test from 'node:test';
import { conclude, judge, previousDeployment, verifyProduction } from '../.github/workflows/verify-production.mjs';

const services = { database: 'connected', schema: 'ready', auth: 'configured_unverified', cache: 'memory' };
const health = (status, over = {}) => ({ status: status === 'ok' ? 200 : 503, headers: { 'x-request-id': 'abcdefgh' }, body: JSON.stringify({ status, services: { ...services, ...over } }) });
const GOOD = health('ok');
const BROKEN = health('degraded', { schema: 'migration_required' });
const OUTAGE = health('degraded', { database: 'unavailable', schema: 'unknown' });

test('an answer is held against the deployment only when nothing else explains it', () => {
  const verdicts = {
    healthy: [GOOD],
    broken: [BROKEN, health('degraded', { auth: 'not_configured' }), { status: 500, headers: { 'x-request-id': 'abcdefgh' }, body: 'Internal Server Error' }, { status: 500, headers: { 'x-vercel-error': 'FUNCTION_INVOCATION_FAILED' } }],
    outage: [OUTAGE, health('degraded', { cache: 'unavailable' })],
    unknown: [
      { status: 0 }, { status: 308 }, { status: 401 }, { status: 403 }, { status: 404 }, { status: 429, headers: { 'x-request-id': 'abcdefgh' } }, { status: 500 }, { status: 502 },
      { status: 504, headers: { 'x-vercel-error': 'FUNCTION_INVOCATION_TIMEOUT' } }, { status: 503, body: '<h1>Paused</h1>' }, { status: 200, body: '<h1>Log in</h1>' }, { status: 200, body: '{"status":"ok"}' },
    ],
  };
  for (const [verdict, answers] of Object.entries(verdicts)) for (const answer of answers) assert.equal(judge(answer).verdict, verdict, JSON.stringify(answer));
});

test('one good answer among six is enough to leave the site alone', () => {
  assert.equal(conclude(['broken', 'healthy', 'healthy']), 'healthy');
  assert.equal(conclude(['healthy']), 'undecided');
  assert.equal(conclude(Array(5).fill('broken')), 'undecided');
  assert.equal(conclude(Array(6).fill('broken')), 'broken');
  assert.equal(conclude(['broken', 'broken', 'healthy', 'broken', 'broken', 'broken']), 'unconfirmed');
  assert.equal(conclude(['broken', 'broken', 'unknown', 'broken', 'broken', 'broken']), 'unconfirmed');
});

const deployment = (uid, created, extra = {}) => ({ uid, created, target: 'production', readyState: 'READY', isRollbackCandidate: true, ...extra });

test('the way back is the newest earlier production deployment', () => {
  const list = [deployment('dpl_new', 50), deployment('dpl_now', 40), deployment('dpl_failed', 39, { readyState: 'ERROR' }), deployment('dpl_preview', 38, { target: null }), deployment('dpl_gone', 37, { isRollbackCandidate: false }), deployment('dpl_before', 30), deployment('dpl_old', 10)];
  assert.equal(previousDeployment(list, { id: 'dpl_now', createdAt: 40 }).uid, 'dpl_before');
  assert.equal(previousDeployment([deployment('dpl_now', 40)], { id: 'dpl_now', createdAt: 40 }), null);
});

/** Runs the check against a pretend site and a pretend Vercel. */
async function run({ answers, env = {}, announced = 'dpl_now', project = 'prj_1', afterRollback = GOOD, moves = false }) {
  let serving = 'dpl_now';
  let probes = 0;
  const log = [];
  const rollbacks = [];
  const urls = [];
  const code = await verifyProduction({
    env: { EVENT_NAME: 'deployment_status', DEPLOYMENT_URL: 'https://site-abc.vercel.app', VERCEL_TOKEN: 'made-up-value', VERCEL_ORG_ID: 'team_1', VERCEL_PROJECT_ID: 'prj_1', ...env },
    sleep: async () => {},
    log: line => log.push(line),
    fetch: async (target, init = {}) => {
      const url = new URL(target);
      urls.push(url);
      if (url.pathname === '/api/health') {
        const answer = serving === 'dpl_now' ? answers[Math.min(probes++, answers.length - 1)] : afterRollback;
        if (!answer.status) throw new Error('no network');
        return new Response(answer.body ?? '', { status: answer.status, headers: answer.headers });
      }
      assert.equal(url.host, 'api.vercel.com');
      if (url.pathname.startsWith('/v4/aliases/')) return Response.json({ projectId: project, deploymentId: serving });
      if (url.pathname === '/v13/deployments/site-abc.vercel.app') return Response.json({ id: announced });
      if (url.pathname === '/v13/deployments/dpl_now') { if (moves) serving = 'dpl_fix'; return Response.json({ id: 'dpl_now', createdAt: 40 }); }
      if (url.pathname === '/v7/deployments') return Response.json({ deployments: [deployment('dpl_now', 40), deployment('dpl_before', 30)] });
      if (init.method === 'POST' && url.pathname.startsWith('/v1/projects/prj_1/rollback/')) { serving = url.pathname.split('/').at(-1); rollbacks.push(serving); return new Response('', { status: 201 }); }
      throw new Error(`unexpected ${url}`);
    },
  });
  return { code, rollbacks, log: log.join('\n'), urls };
}

test('a broken deployment is rolled back, and the run stays red', async () => {
  const { code, rollbacks, log, urls } = await run({ answers: [BROKEN] });
  assert.deepEqual(rollbacks, ['dpl_before']);
  assert.equal(code, 1);
  assert.match(log, /rolled back to dpl_before, which is now healthy/);
  assert.ok(urls.filter(url => url.pathname === '/api/health').every(url => url.host === 'jiit-toppers.vercel.app'), 'the one-off address redirects, so it is never probed');
  assert.ok(!log.includes('made-up-value'));
});

test('nothing is rolled back without proof', async () => {
  const cases = {
    healthy: [{ answers: [GOOD] }, 0, /healthy/],
    'recovers while starting': [{ answers: [{ status: 0 }, BROKEN, GOOD, GOOD] }, 0, /healthy/],
    'database outage': [{ answers: [OUTAGE] }, 1, /nothing shows that this deployment is the cause/],
    'no network': [{ answers: [{ status: 0 }] }, 1, /Nothing was rolled back/],
    'login wall': [{ answers: [{ status: 401 }] }, 1, /Nothing was rolled back/],
    'mixed answers': [{ answers: [BROKEN, BROKEN, GOOD, BROKEN] }, 1, /Nothing was rolled back/],
    'fixed just before': [{ answers: [...Array(6).fill(BROKEN), GOOD] }, 1, /changed during the check/],
    'replaced meanwhile': [{ answers: [BROKEN], moves: true }, 1, /Nothing was rolled back/],
    'another deployment serves': [{ answers: [BROKEN], announced: 'dpl_other' }, 1, /not the one serving/],
    'another project': [{ answers: [BROKEN], project: 'prj_2' }, 1, /does not belong/],
    'by hand, not allowed': [{ answers: [BROKEN], env: { EVENT_NAME: 'workflow_dispatch', ALLOW_ROLLBACK: 'false' } }, 1, /not allowed to/],
    'another address': [{ answers: [BROKEN], env: { EVENT_NAME: 'workflow_dispatch', TARGET_URL: 'https://other.example', ALLOW_ROLLBACK: 'true' } }, 1, /only on the production address/],
    'plain http': [{ answers: [GOOD], env: { TARGET_URL: 'http://other.example' } }, 1, /https/],
  };
  for (const [name, [input, code, message]] of Object.entries(cases)) {
    const result = await run(input);
    assert.deepEqual(result.rollbacks, [], name);
    assert.equal(result.code, code, `${name}: ${result.log}`);
    assert.match(result.log, message, name);
  }
});

test('every missing secret is named', async () => {
  const env = { VERCEL_TOKEN: '', VERCEL_PROJECT_ID: ' ' };
  const broken = await run({ answers: [BROKEN], env });
  assert.equal(broken.code, 1);
  assert.match(broken.log, /::error::.*Set VERCEL_TOKEN, VERCEL_PROJECT_ID in/);
  const asked = await run({ answers: [GOOD], env: { ...env, EVENT_NAME: 'workflow_dispatch', ALLOW_ROLLBACK: 'true' } });
  assert.equal(asked.code, 1);
  assert.match(asked.log, /::error::Set VERCEL_TOKEN, VERCEL_PROJECT_ID in/);
  const healthy = await run({ answers: [GOOD], env });
  assert.equal(healthy.code, 0);
  assert.match(healthy.log, /::warning::.*VERCEL_TOKEN, VERCEL_PROJECT_ID/);
});
