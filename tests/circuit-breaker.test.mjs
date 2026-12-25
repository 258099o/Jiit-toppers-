import test from 'node:test';
import assert from 'node:assert/strict';
import { CircuitOpenError, createCircuitBreaker } from '../lib/server/circuit-breaker.mjs';

test('opens after the configured consecutive failure threshold', async () => {
  const breaker = createCircuitBreaker({ failureThreshold: 2, resetTimeoutMs: 1000 });
  const fail = async () => { throw new Error('dependency unavailable'); };
  await assert.rejects(breaker.execute(fail), /dependency unavailable/);
  await assert.rejects(breaker.execute(fail), /dependency unavailable/);
  assert.equal(breaker.getState(), 'open');
  await assert.rejects(breaker.execute(async () => 'ok'), CircuitOpenError);
});

test('allows one half-open probe and closes after success', async () => {
  let time = 100;
  const breaker = createCircuitBreaker({ failureThreshold: 1, resetTimeoutMs: 50, now: () => time });
  await assert.rejects(breaker.execute(async () => { throw new Error('down'); }));
  time = 151;
  assert.equal(breaker.getState(), 'half-open');
  let release;
  const probe = breaker.execute(() => new Promise(resolve => { release = resolve; }));
  await assert.rejects(breaker.execute(async () => 'second probe'), CircuitOpenError);
  release('healthy');
  assert.equal(await probe, 'healthy');
  assert.equal(breaker.getState(), 'closed');
});

test('reset clears the open state', async () => {
  const breaker = createCircuitBreaker({ failureThreshold: 1 });
  await assert.rejects(breaker.execute(async () => { throw new Error('down'); }));
  breaker.reset();
  assert.equal(breaker.getState(), 'closed');
  assert.equal(await breaker.execute(async () => 42), 42);
});
