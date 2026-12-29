/**
 * Checks the live site after a deployment and, only when that deployment itself is shown to be
 * broken, puts the previous one back. Run by ops-deploy-verify.yml; tested by tests/verify-production.test.mjs.
 *
 * The rule it keeps: never roll back a healthy deployment because of a signal that was not verified.
 * An answer that could come from the network, a login wall, a rate limit, a redirect, or an outage
 * of a service the site depends on is reported, and nothing is rolled back.
 */
import { pathToFileURL } from 'node:url';

const DEFAULT_SITE = 'https://jiit-toppers.vercel.app';
const PROBES = 6;
const PROBE_GAP_MS = 15_000;
const SECRETS = ['VERCEL_TOKEN', 'VERCEL_ORG_ID', 'VERCEL_PROJECT_ID'];
/** Faults that come with a deployment (its settings, or code newer than the database), so the previous one would not have them. */
const OWN_FAULTS = { database: ['not_configured'], schema: ['migration_required'], auth: ['not_configured'] };

/**
 * What one answer from /api/health says about the deployment.
 * @returns {{ verdict: 'healthy' | 'broken' | 'outage' | 'unknown', why: string }}
 */
export function judge({ status, headers = {}, body = '' }) {
  if (!status) return { verdict: 'unknown', why: 'no answer' };
  let health = null;
  try { health = JSON.parse(body); } catch { /* Not our JSON. */ }
  const services = health?.services;
  if (services && typeof services === 'object') {
    if (status === 200 && health.status === 'ok') return { verdict: 'healthy', why: 'status ok' };
    if (status === 503 && health.status === 'degraded') {
      const faults = Object.entries(OWN_FAULTS).filter(([name, values]) => values.includes(services[name])).map(([name]) => `${name}: ${services[name]}`);
      if (faults.length) return { verdict: 'broken', why: faults.join(', ') };
      return { verdict: 'outage', why: Object.entries(services).map(([name, value]) => `${name}: ${value}`).join(', ') };
    }
  }
  const vercelError = headers['x-vercel-error'] ?? '';
  if (status >= 500 && /^(FUNCTION_INVOCATION_FAILED|MIDDLEWARE_INVOCATION_FAILED)$/.test(vercelError)) return { verdict: 'broken', why: vercelError };
  // Only this site's own proxy adds a request ID, so its code ran and then crashed.
  if (status === 500 && headers['x-request-id']) return { verdict: 'broken', why: 'the site crashed while answering' };
  return { verdict: 'unknown', why: `HTTP ${status}${vercelError ? ` ${vercelError}` : ''}` };
}

/** Healthy after two good answers in a row; broken only when every answer said so. */
export function conclude(verdicts) {
  if (verdicts.length >= 2 && verdicts.slice(-2).every(verdict => verdict === 'healthy')) return 'healthy';
  if (verdicts.length < PROBES) return 'undecided';
  return verdicts.every(verdict => verdict === 'broken') ? 'broken' : 'unconfirmed';
}

/** The deployment that served production before this one. */
export function previousDeployment(deployments, current) {
  return deployments
    .filter(item => item.uid !== current.id && item.target === 'production' && item.readyState === 'READY' && item.isRollbackCandidate !== false && item.created < current.createdAt)
    .sort((a, b) => b.created - a.created)[0] ?? null;
}

export async function verifyProduction({ env, fetch, sleep, log }) {
  const fail = message => { log(`::error::${message}`); return 1; };
  const automatic = env.EVENT_NAME === 'deployment_status';
  const custom = env.TARGET_URL?.trim();
  const wantsRollback = automatic || env.ALLOW_ROLLBACK === 'true';
  let site;
  try { site = new URL(custom || env.PRODUCTION_URL?.trim() || DEFAULT_SITE); } catch { return fail('The address to check is not a valid URL.'); }
  if (site.protocol !== 'https:') return fail('The address to check must start with https://.');
  if (custom && env.ALLOW_ROLLBACK === 'true') return fail('Rollback works only on the production address. Leave target_url empty to use it.');

  const missing = SECRETS.filter(name => !env[name]?.trim());
  const missingText = `Set ${missing.join(', ')} in the repository's Actions secrets to let this workflow roll back.`;
  if (missing.length && env.ALLOW_ROLLBACK === 'true') return fail(missingText);

  const probe = async () => {
    let answer = { status: 0 };
    try {
      const response = await fetch(new URL('/api/health', site), { redirect: 'manual', headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(20_000) });
      answer = { status: response.status, headers: Object.fromEntries(response.headers), body: (await response.text()).slice(0, 20_000) };
    } catch { /* No answer: judged as unknown. */ }
    const result = judge(answer);
    log(`${site.host}: ${result.verdict} (${result.why})`);
    return result;
  };

  const results = [];
  let outcome = 'undecided';
  while (outcome === 'undecided') {
    if (results.length) await sleep(PROBE_GAP_MS);
    results.push(await probe());
    outcome = conclude(results.map(result => result.verdict));
  }
  if (outcome === 'healthy') {
    if (missing.length) log(`::warning::The site is healthy, but a broken deployment could not be rolled back. ${missingText}`);
    return 0;
  }
  const { why } = results.at(-1);
  if (outcome === 'unconfirmed') return fail(`The site did not prove healthy (last: ${why}), but nothing shows that this deployment is the cause. Nothing was rolled back; look at it by hand.`);
  if (!wantsRollback) return fail(`The deployment is broken (${why}). Nothing was rolled back, because this run was not allowed to.`);
  if (missing.length) return fail(`The deployment is broken (${why}) and was not rolled back. ${missingText}`);

  const api = async (path, init = {}) => {
    const url = new URL(path, 'https://api.vercel.com');
    // A personal account has a user ID here, which is not a team.
    if (env.VERCEL_ORG_ID.trim().startsWith('team_')) url.searchParams.set('teamId', env.VERCEL_ORG_ID.trim());
    const response = await fetch(url, { ...init, headers: { authorization: `Bearer ${env.VERCEL_TOKEN.trim()}` }, signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`Vercel answered ${response.status} to ${init.method ?? 'GET'} ${url.pathname}`);
    return response.json().catch(() => ({}));
  };
  const project = env.VERCEL_PROJECT_ID.trim();
  const servingId = async () => {
    const alias = await api(`/v4/aliases/${site.host}`);
    if (alias.projectId !== project) throw new Error(`${site.host} does not belong to the project in VERCEL_PROJECT_ID`);
    return alias.deploymentId;
  };

  try {
    const serving = await servingId();
    if (automatic) {
      let host;
      try { host = new URL(env.DEPLOYMENT_URL).host; } catch { return fail('The deployment event names no address, so nothing was rolled back.'); }
      const announced = await api(`/v13/deployments/${host}`);
      if (announced.id !== serving) return fail('The site is broken, but the deployment that was announced is not the one serving it. Nothing was rolled back.');
    }
    const current = await api(`/v13/deployments/${serving}`);
    const { deployments = [] } = await api(`/v7/deployments?projectId=${encodeURIComponent(project)}&target=production&state=READY&limit=20`);
    const previous = previousDeployment(deployments, current);
    if (!previous) return fail(`The deployment is broken (${why}), and there is no earlier one to go back to.`);

    // Someone may have fixed or replaced it while this ran.
    if ((await probe()).verdict !== 'broken' || (await servingId()) !== serving) return fail('The site changed during the check. Nothing was rolled back; run the check again.');
    log(`Rolling back from ${serving} to ${previous.uid}.`);
    await api(`/v1/projects/${encodeURIComponent(project)}/rollback/${encodeURIComponent(previous.uid)}`, { method: 'POST' });
    for (let attempt = 0; attempt < 12 && (await servingId()) !== previous.uid; attempt += 1) await sleep(10_000);
    if ((await servingId()) !== previous.uid) return fail('Vercel accepted the rollback, but the previous deployment is not serving the site yet. Check the Vercel dashboard.');
    const after = await probe();
    // Still red: a person has to know that the release did not stay live.
    return fail(`The new deployment was broken (${why}) and was rolled back to ${previous.uid}, which is now ${after.verdict} (${after.why}). New deployments will not go live by themselves until one is promoted in Vercel.`);
  } catch (error) {
    return fail(`The deployment is broken (${why}), and the rollback did not finish: ${error instanceof Error ? error.message : 'unknown error'}.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await verifyProduction({ env: process.env, fetch, sleep: ms => new Promise(resolve => setTimeout(resolve, ms)), log: console.log });
}
