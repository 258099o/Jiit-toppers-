import test from 'node:test';
import assert from 'node:assert/strict';
import { CircuitOpenError, createCircuitBreaker } from '../lib/http/circuit-breaker.mjs';
import { createCircuitProtectedFetch } from '../lib/server/circuit-protected-fetch.mjs';

function response(payload, status = 200) {
  return new Response(typeof payload === 'string' ? payload : JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('passes through valid Redis JSON responses without consuming the caller body', async () => {
  const breaker = createCircuitBreaker({ name: 'redis-fetch-success', failureThreshold: 2 });
  const fetchProtected = createCircuitProtectedFetch(breaker, async () => response({ result: 'PONG' }));
  const result = await fetchProtected('https://redis.example.test', { method: 'POST' });
  assert.equal(result.ok, true);
  assert.deepEqual(await result.json(), { result: 'PONG' });
  assert.equal(breaker.snapshot().state, 'CLOSED');
});

test('counts HTTP failures as breaker failures', async () => {
  const breaker = createCircuitBreaker({ name: 'redis-fetch-http', failureThreshold: 1 });
  const fetchProtected = createCircuitProtectedFetch(breaker, async () => response({ error: 'unavailable' }, 503));
  await assert.rejects(fetchProtected('https://redis.example.test', {}), /Redis request failed/);
  assert.equal(breaker.snapshot().state, 'OPEN');
});

test('counts Upstash command and pipeline item errors even when HTTP status is 200', async () => {
  for (const payload of [{ error: 'WRONGTYPE' }, [{ result: 1 }, { error: 'ERR script failed' }]]) {
    const breaker = createCircuitBreaker({ name: 'redis-command-error', failureThreshold: 1 });
    const fetchProtected = createCircuitProtectedFetch(breaker, async () => response(payload));
    await assert.rejects(fetchProtected('https://redis.example.test', {}), /Redis (command|pipeline command) failed/);
    assert.equal(breaker.snapshot().state, 'OPEN');
  }
});

test('counts malformed and non-object responses as dependency failures', async () => {
  for (const payload of ['not-json', 'null', '"PONG"', '42']) {
    const breaker = createCircuitBreaker({ name: 'redis-invalid-response', failureThreshold: 1 });
    const fetchProtected = createCircuitProtectedFetch(breaker, async () => response(payload));
    await assert.rejects(fetchProtected('https://redis.example.test', {}), /Redis returned an invalid response/);
    assert.equal(breaker.snapshot().state, 'OPEN');
  }
});

test('does not call Redis while the shared circuit is open', async () => {
  const breaker = createCircuitBreaker({ name: 'redis-fast-fail', failureThreshold: 1 });
  await assert.rejects(breaker.execute(async () => { throw new Error('offline'); }));
  let calls = 0;
  const fetchProtected = createCircuitProtectedFetch(breaker, async () => {
    calls += 1;
    return response({ result: 'PONG' });
  });
  await assert.rejects(fetchProtected('https://redis.example.test', {}), CircuitOpenError);
  assert.equal(calls, 0);
});
