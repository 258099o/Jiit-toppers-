import test from 'node:test';
import assert from 'node:assert/strict';
import { fingerprintRequestBody } from '../lib/http/idempotency-fingerprint.mjs';

test('request fingerprints are stable for identical bytes', () => {
  const body = Buffer.from('{"semester":3,"subject":"DBMS"}');
  assert.equal(fingerprintRequestBody(body), fingerprintRequestBody(new Uint8Array(body)));
  assert.equal(fingerprintRequestBody(body), fingerprintRequestBody(body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength)));
});

test('request fingerprints differ when even one request byte changes', () => {
  assert.notEqual(
    fingerprintRequestBody('{"amount":10}'),
    fingerprintRequestBody('{"amount":100}'),
  );
});

test('request fingerprints reject unsupported values', () => {
  assert.throws(() => fingerprintRequestBody({ amount: 10 }), /must be bytes or a string/);
});
