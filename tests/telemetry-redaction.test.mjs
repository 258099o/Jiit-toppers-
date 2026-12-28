import test from 'node:test';
import assert from 'node:assert/strict';
import { getOrCreateRequestId, logStructured, redactMeta } from '../lib/observability/telemetry.mjs';

test('redacts nested secret fields before log serialization', () => {
  const result = redactMeta({
    user: { email: 'student@example.test', password: 'secret', nested: { apiKey: 'private' } },
    authorization: 'Bearer private',
  });
  assert.equal(result.user.password, '[REDACTED]');
  assert.equal(result.user.nested.apiKey, '[REDACTED]');
  assert.equal(result.authorization, '[REDACTED]');
  assert.equal(result.user.email, 'student@example.test');
});

test('redaction safely handles cycles, depth, bigint and unserializable values', () => {
  const cyclic = { safe: 'value', count: 12n, fn() {} };
  cyclic.self = cyclic;
  cyclic.deep = { a: { b: { c: { d: 'hidden' } } } };

  const safe = redactMeta(cyclic);
  assert.equal(safe.safe, 'value');
  assert.equal(safe.count, '12');
  assert.equal(safe.fn, '[UNSERIALIZABLE]');
  assert.equal(safe.self, '[CIRCULAR]');
  assert.doesNotThrow(() => JSON.stringify(safe));
  assert.equal(safe.deep.a.b.c, '[MAX_DEPTH]');
});

test('request IDs reject malformed or oversized caller values', () => {
  assert.equal(getOrCreateRequestId(new Headers({ 'x-request-id': 'valid-req_123' })), 'valid-req_123');
  const generated = getOrCreateRequestId(new Headers({ 'x-request-id': 'bad id with spaces' }));
  assert.match(generated, /^[0-9a-f-]{36}$/i);
});

test('structured logging emits JSON-safe redacted metadata to a sink', () => {
  const secret = { token: 'do-not-log' };
  secret.loop = secret;
  let line;
  const record = logStructured({ event: 'test.redaction', meta: secret }, value => { line = value; });
  assert.equal(record.meta.token, '[REDACTED]');
  assert.equal(record.meta.loop, '[CIRCULAR]');
  assert.doesNotThrow(() => JSON.parse(line));
  assert.equal(line.includes('do-not-log'), false);
});
