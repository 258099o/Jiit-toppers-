import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  addCountsCommand, createPending, createSender, histogramPercentile, hourKey, HOUR_TTL_SECONDS, MAX_FIELDS, recentHourKeys, slowestRoutes, summariseHours,
} from '../lib/observability/shared-metrics.mjs';
import { markRequestFailed, takeRequestFailed } from '../lib/observability/telemetry.mjs';

const HOUR = 3_600_000;

/** A shared store that adds the counts it is sent, as the script does in Redis. */
function createStore() {
  const hashes = new Map();
  return {
    async send([, , , key, , , ...pairs]) {
      const hash = hashes.get(key) ?? new Map();
      hashes.set(key, hash);
      for (let at = 0; at < pairs.length; at += 2) hash.set(pairs[at], (hash.get(pairs[at]) ?? 0) + pairs[at + 1]);
    },
    read: now => recentHourKeys(now).map(key => [...(hashes.get(key) ?? [])].flatMap(([field, count]) => [field, String(count)])),
  };
}

test('two servers add up to one summary', async () => {
  const store = createStore();
  const now = 500_000 * HOUR + 5;
  for (const [ms, failed] of [[40, false], [4000, true]]) {
    const pending = createPending();
    for (let i = 0; i < 10; i += 1) pending.route('GET /api/vault', ms, failed);
    pending.cache(true); pending.cache(true); pending.cache(false);
    pending.query(900, true); pending.failure();
    assert.equal(await createSender({ pending, send: store.send, now: () => now })(), true);
  }
  const { answers, routes, cache, database, failures } = summariseHours(store.read(now));
  assert.equal(answers.count, 20);
  assert.equal(answers.errors, 10);
  assert.equal(answers.errorPercent, 50);
  assert.ok(answers.p50Ms > 25 && answers.p50Ms <= 50, `${answers.p50Ms}`);
  assert.ok(answers.p95Ms > 2500 && answers.p95Ms <= 5000, `${answers.p95Ms}`);
  assert.ok(answers.p99Ms >= answers.p95Ms);
  assert.deepEqual(routes.map(({ route, count, errors }) => ({ route, count, errors })), [{ route: 'GET /api/vault', count: 20, errors: 10 }]);
  assert.deepEqual(cache, { reads: 6, hitPercent: 66.7 });
  assert.equal(database.slow, 2);
  assert.equal(failures, 2);
});

test('only the last 24 hours are read, and each hour expires', () => {
  const now = 500_000 * HOUR;
  const keys = recentHourKeys(now);
  assert.equal(new Set(keys).size, 24);
  assert.equal(keys[0], hourKey(now));
  assert.ok(!keys.includes(hourKey(now - 24 * HOUR)));
  const command = addCountsCommand([['f', 2]], now);
  assert.deepEqual(command.slice(2), [1, hourKey(now), HOUR_TTL_SECONDS, MAX_FIELDS, 'f', 2]);
  assert.ok(HOUR_TTL_SECONDS >= 25 * 3600);
});

test('made-up addresses cannot grow what is kept or sent', () => {
  const pending = createPending();
  for (let i = 0; i < 5000; i += 1) pending.route(`GET /api/x|${i}`, i, true);
  assert.ok(pending.size() <= 61 * 16, `${pending.size()}`);
  const { routes, answers } = summariseHours([pending.take().flat()]);
  assert.equal(answers.count, 5000);
  assert.equal(routes.length, 61);
  assert.ok(routes.find(({ route }) => route === 'other').count > 4900);
  assert.equal(pending.size(), 0);
});

test('sending is spaced out, never doubled and never repeated after a failure', async () => {
  let clock = 0;
  let sent = 0;
  let release;
  const pending = createPending();
  const sendIfDue = createSender({ pending, everyMs: 30_000, now: () => clock, send: () => { sent += 1; return new Promise((_, reject) => { release = reject; }); } });
  assert.equal(await sendIfDue(), false, 'nothing to send');
  pending.failure();
  const first = sendIfDue();
  pending.failure();
  assert.equal(await sendIfDue(), false, 'one is already on its way');
  release(new Error('Redis is away'));
  assert.equal(await first, false);
  assert.equal(await sendIfDue(), false, 'too soon');
  clock = 30_000;
  const second = sendIfDue();
  assert.equal(sent, 2);
  assert.equal(pending.size(), 0, 'the lost counts are not put back');
  release(new Error('still away'));
  await second;
  pending.failure();
  assert.equal(await sendIfDue(), false, 'too soon again');
  const early = sendIfDue(true);
  assert.equal(sent, 3, 'an admin asking does not wait');
  release(new Error('away'));
  await early;
});

test('damaged values in the shared store are ignored', () => {
  const empty = summariseHours([]);
  assert.equal(empty.answers.errorPercent, null);
  assert.equal(empty.cache.hitPercent, null);
  assert.equal(empty.answers.p95Ms, 0);
  const damaged = summariseHours([['r|GET /a|99', '4', 'r|GET /a|2', 'many', 'q|x', '3', 'c|h', '-1', 'nonsense', '5', 'f'], null]);
  assert.equal(damaged.answers.count, 0);
  assert.equal(damaged.cache.reads, 0);
  assert.equal(damaged.database.count, 0);
});

test('percentiles stay inside their bucket', () => {
  assert.equal(histogramPercentile([10], 50), 5);
  assert.equal(histogramPercentile([0, 0, 10], 100), 50);
  assert.equal(histogramPercentile(Object.assign([], { 14: 3 }), 95), 20_000);
});

test('slow routes need a few answers before they lead the list', () => {
  const route = (name, count, p95Ms) => ({ route: name, count, errors: 0, p50Ms: 1, p95Ms });
  assert.deepEqual(slowestRoutes([route('once', 1, 9000), route('steady', 50, 300), route('slow', 5, 800)]).map(r => r.route), ['slow', 'steady']);
  assert.deepEqual(slowestRoutes([route('once', 1, 9000)]).map(r => r.route), ['once']);
});

test('a failed request is remembered once, and only so many are kept', () => {
  markRequestFailed('request-one');
  assert.equal(takeRequestFailed('request-one'), true);
  assert.equal(takeRequestFailed('request-one'), false);
  markRequestFailed(null);
  assert.equal(takeRequestFailed(null), false);
  for (let i = 0; i < 600; i += 1) markRequestFailed(`request-${i}`);
  assert.equal(takeRequestFailed('request-0'), false);
  assert.equal(takeRequestFailed('request-599'), true);
});

test('the job queue is read under the names it is written', () => {
  const names = file => [...readFileSync(new URL(file, import.meta.url), 'utf8').matchAll(/'(jt:jobs:(?:pending|dlq))'/g)].map(match => match[1]).sort();
  assert.deepEqual(names('../lib/observability/job-queue.ts'), names('../lib/server/queue.ts'));
});
