import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashSecretScrypt,
  verifySecretScrypt,
  generateTotpSecret,
  generateTotpCode,
  verifyTotpCode,
} from '../lib/auth/crypto-hardening.mjs';

test('scrypt hashes verify only with their original secret', () => {
  const encoded = hashSecretScrypt('recovery-code-example');
  assert.equal(verifySecretScrypt('recovery-code-example', encoded), true);
  assert.equal(verifySecretScrypt('wrong-recovery-code', encoded), false);
});

test('scrypt verifier rejects attacker-controlled work factors and malformed encodings', () => {
  const encoded = hashSecretScrypt('recovery-code-example');
  const parts = encoded.split('$');
  const excessiveCost = [...parts];
  excessiveCost[1] = '1073741824';
  assert.equal(verifySecretScrypt('recovery-code-example', excessiveCost.join('$')), false);

  const excessiveParallelism = [...parts];
  excessiveParallelism[3] = '999999';
  assert.equal(verifySecretScrypt('recovery-code-example', excessiveParallelism.join('$')), false);
  assert.equal(verifySecretScrypt('recovery-code-example', 'scrypt$16384$8$1$!!!!$!!!!'), false);
  assert.equal(verifySecretScrypt('x'.repeat(4097), encoded), false);
});

test('TOTP accepts current codes and rejects invalid or unbounded verification windows', () => {
  const secret = generateTotpSecret();
  const nowMs = 1_800_000_000_000;
  const code = generateTotpCode(secret, nowMs);
  assert.equal(verifyTotpCode(secret, code, { nowMs }), true);
  assert.equal(verifyTotpCode(secret, code, { nowMs, window: 3 }), false);
  assert.equal(verifyTotpCode(secret, code, { nowMs, window: -1 }), false);
  assert.equal(verifyTotpCode(secret, code, { nowMs, stepSeconds: 0 }), false);
  assert.equal(verifyTotpCode(secret, code, { nowMs: Number.POSITIVE_INFINITY }), false);
});
