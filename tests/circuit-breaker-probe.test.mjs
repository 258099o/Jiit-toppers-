import test from 'node:test';
import assert from 'node:assert/strict';
import { CircuitOpenError, createCircuitBreaker } from '../lib/http/circuit-breaker.mjs';

test('only one concurrent request is admitted as a half-open probe', async () => {
  let now = 1_000;
  const breaker = createCircuitBreaker({ name: 'probe-test', failureThreshold: 1, cooldownMs: 100, now: () => now });
  await assert.rejects(breaker.execute(async () => { throw new Error('offline'); }));
  now += 100;

  let finishProbe;
  const first = breaker.execute(() => new Promise(resolve => { finishProbe = resolve; }));
  await assert.rejects(breaker.execute(async () => 'must-not-run'), CircuitOpenError);
  finishProbe('healthy');
  assert.equal(await first, 'healthy');
  assert.equal(breaker.snapshot(now).state, 'CLOSED');
});

test('a failed half-open probe reopens the circuit and resets probe ownership', async () => {
  let now = 2_000;
  const breaker = createCircuitBreaker({ name: 'probe-failure-test', failureThreshold: 1, cooldownMs: 100, now: () => now });
  await assert.rejects(breaker.execute(async () => { throw new Error('offline'); }));
  now += 100;
  await assert.rejects(breaker.execute(async () => { throw new Error('still offline'); }));
  assert.equal(breaker.snapshot(now).state, 'OPEN');
  await assert.rejects(breaker.execute(async () => 'blocked'), CircuitOpenError);
});
