import test from 'node:test';
import assert from 'node:assert/strict';
import { idempotencyClaimDeleteScript, idempotencyClaimSetScript } from '../lib/server/idempotency-redis.mjs';

test('claim completion checks the current Redis owner token before replacing the claim', () => {
  assert.ok(idempotencyClaimSetScript.includes('obj.token ~= ARGV[1]'));
  assert.ok(idempotencyClaimSetScript.includes("redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3])"));
  assert.ok(idempotencyClaimSetScript.includes('if not v then return 0 end'));
});

test('claim cleanup checks the current Redis owner token before deleting', () => {
  assert.ok(idempotencyClaimDeleteScript.includes('obj.token ~= ARGV[1]'));
  assert.ok(idempotencyClaimDeleteScript.includes("redis.call('DEL',KEYS[1])"));
  assert.ok(idempotencyClaimDeleteScript.includes('if not v then return 0 end'));
});
