import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildTotpUri,
  constantTimeEqual,
  generateTotpCode,
  generateTotpSecret,
  hashSecretScrypt,
  verifySecretScrypt,
  verifyTotpCode,
} from '../lib/auth/crypto-hardening.mjs';
import { pooledDatabaseUrl } from '../lib/db/pool-url.mjs';
import { CircuitOpenError, createCircuitBreaker } from '../lib/http/circuit-breaker.mjs';
import { signWebhookPayload, verifyWebhookSignature } from '../lib/http/webhook-verify.mjs';
import {
  getLatencyStats,
  getOrCreateRequestId,
  logStructured,
  recordRouteLatency,
  redactMeta,
  resetLatencyStats,
} from '../lib/observability/telemetry.mjs';

test('pooledDatabaseUrl appends pooling defaults only for managed pooler hosts', () => {
  const local = pooledDatabaseUrl('postgresql://postgres:postgres@localhost:5432/jiit_toppers?schema=public');
  assert.equal(local, 'postgresql://postgres:postgres@localhost:5432/jiit_toppers?schema=public');

  const neonPooler = pooledDatabaseUrl('postgresql://u:p@ep-cool-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require');
  const parsedNeon = new URL(neonPooler);
  assert.equal(parsedNeon.searchParams.get('pgbouncer'), 'true');
  assert.equal(parsedNeon.searchParams.get('connection_limit'), '10');
  assert.equal(parsedNeon.searchParams.get('pool_timeout'), '15');

  const supabasePooler = pooledDatabaseUrl('postgresql://u:p@aws-0-ap-south-1.pooler.supabase.com:6543/postgres');
  const parsedSupa = new URL(supabasePooler);
  assert.equal(parsedSupa.searchParams.get('pgbouncer'), 'true');
});

test('scrypt secret hashing and constant-time comparison round-trip safely', () => {
  const hash = hashSecretScrypt('super-secret-admin-key-2026');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(verifySecretScrypt('super-secret-admin-key-2026', hash), true);
  assert.equal(verifySecretScrypt('wrong-key', hash), false);
  assert.equal(verifySecretScrypt('anything', 'invalid-format'), false);
  assert.equal(constantTimeEqual('abc', 'abc'), true);
  assert.equal(constantTimeEqual('abc', 'abd'), false);
});

test('TOTP 2FA generator and window verifier follow RFC 6238', () => {
  const secret = generateTotpSecret();
  const uri = buildTotpUri({ secret, account: 'admin@jiit.ac.in' });
  assert.ok(uri.startsWith('otpauth://totp/'));

  const nowMs = 1_700_000_000_000;
  const code = generateTotpCode(secret, nowMs);
  assert.match(code, /^\d{6}$/);
  assert.equal(verifyTotpCode(secret, code, { nowMs }), true);
  assert.equal(verifyTotpCode(secret, code, { nowMs: nowMs + 30_000, window: 1 }), true);
  assert.equal(verifyTotpCode(secret, code, { nowMs: nowMs + 120_000, window: 1 }), false);
  assert.equal(verifyTotpCode(secret, '000000', { nowMs: 0 }), false);
});

test('webhook signature verification enforces HMAC validity and replay timestamp window', () => {
  const rawBody = JSON.stringify({ title: 'SIH 2027', url: 'https://sih.gov.in' });
  const secret = 'webhook_signing_secret_minimum_16_chars';
  const nowSec = 1_700_000_000;
  const header = signWebhookPayload(rawBody, secret, nowSec);

  assert.deepEqual(verifyWebhookSignature({ rawBody, signatureHeader: header, secret, nowSec }), {
    ok: true,
    timestamp: nowSec,
  });

  const tampered = verifyWebhookSignature({
    rawBody: `${rawBody} `,
    signatureHeader: header,
    secret,
    nowSec,
  });
  assert.equal(tampered.ok, false);
  assert.equal(tampered.reason, 'SIGNATURE_MISMATCH');

  const expired = verifyWebhookSignature({
    rawBody,
    signatureHeader: header,
    secret,
    nowSec: nowSec + 600,
    toleranceSeconds: 300,
  });
  assert.equal(expired.ok, false);
  assert.equal(expired.reason, 'SIGNATURE_EXPIRED');
});

test('circuit breaker opens after threshold and recovers via half-open state', async () => {
  let clock = 1000;
  const breaker = createCircuitBreaker({
    name: 'test-upstream',
    failureThreshold: 2,
    cooldownMs: 5000,
    now: () => clock,
  });

  await assert.rejects(() => breaker.execute(async () => { throw new Error('boom-1'); }));
  assert.equal(breaker.snapshot(clock).state, 'CLOSED');

  await assert.rejects(() => breaker.execute(async () => { throw new Error('boom-2'); }));
  assert.equal(breaker.snapshot(clock).state, 'OPEN');

  await assert.rejects(
    () => breaker.execute(async () => 'should-not-run'),
    err => err instanceof CircuitOpenError,
  );

  clock += 5000;
  assert.equal(breaker.snapshot(clock).state, 'HALF_OPEN');
  const recovered = await breaker.execute(async () => 'ok');
  assert.equal(recovered, 'ok');
  assert.equal(breaker.snapshot(clock).state, 'CLOSED');
});

test('telemetry tracks P95 latency, generates request IDs, and redacts sensitive fields', () => {
  resetLatencyStats();
  for (let ms = 10; ms <= 100; ms += 10) {
    recordRouteLatency('/api/test', ms, ms === 100 ? 500 : 200);
  }
  const stats = getLatencyStats();
  assert.equal(stats.totalCount, 10);
  assert.equal(stats.totalErrors, 1);
  assert.equal(stats.routes['/api/test'].p95Ms, 100);
  assert.equal(stats.routes['/api/test'].p50Ms, 50);

  const reqId = getOrCreateRequestId(new Headers({ 'x-request-id': 'req_trace_12345' }));
  assert.equal(reqId, 'req_trace_12345');
  assert.match(getOrCreateRequestId(new Headers()), /^[0-9a-f-]{36}$/i);

  const redacted = redactMeta({ token: 'secret123', nested: { database_url: 'postgres://...', ok: 'visible' } });
  assert.equal(redacted.token, '[REDACTED]');
  assert.equal(redacted.nested.database_url, '[REDACTED]');
  assert.equal(redacted.nested.ok, 'visible');

  let captured = '';
  logStructured({ level: 'info', event: 'test', requestId: reqId, meta: { secret: 'xyz' } }, line => {
    captured = line;
  });
  assert.ok(captured.includes('"secret":"[REDACTED]"'));
});

test('every PostgreSQL table created in prisma/migrations has Row Level Security enabled', () => {
  const migrationsRoot = path.join(process.cwd(), 'prisma', 'migrations');
  const dirs = fs.readdirSync(migrationsRoot).filter(name => {
    const full = path.join(migrationsRoot, name);
    return fs.statSync(full).isDirectory();
  });

  const createdTables = new Set();
  const rlsEnabledTables = new Set();

  for (const dir of dirs) {
    const sqlPath = path.join(migrationsRoot, dir, 'migration.sql');
    if (!fs.existsSync(sqlPath)) continue;
    const sql = fs.readFileSync(sqlPath, 'utf8');
    for (const match of sql.matchAll(/CREATE TABLE\s+"([^"]+)"/g)) {
      createdTables.add(match[1]);
    }
    for (const match of sql.matchAll(/ALTER TABLE\s+"([^"]+)"\s+ENABLE ROW LEVEL SECURITY/g)) {
      rlsEnabledTables.add(match[1]);
    }
  }

  assert.ok(createdTables.size >= 30, `Expected >= 30 tables, saw ${createdTables.size}`);
  for (const table of createdTables) {
    assert.ok(rlsEnabledTables.has(table), `Missing ENABLE ROW LEVEL SECURITY for table "${table}"`);
  }
});
