import test from 'node:test';
import assert from 'node:assert/strict';
import './fixtures/site-modules.mjs';
import { signWebhookPayload } from '../lib/http/webhook-verify.mjs';

test('a captured webhook cannot be run again under another idempotency key', async () => {
  const secret = 'webhook-replay-test-secret-value';
  process.env.WEBHOOK_SIGNING_SECRET = secret;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  const { NextRequest } = await import('next/server.js');
  const { POST } = await import('../app/api/webhooks/events/route.ts');
  const body = JSON.stringify({ eventId: 'event-1', type: 'ops.heartbeat' });
  const signature = signWebhookPayload(body, secret);
  const send = headers => POST(new NextRequest('https://example.test/api/webhooks/events', { method: 'POST', body, headers: { 'x-webhook-signature': signature, ...headers } }));

  const first = await send({});
  assert.equal(first.status, 202);
  // The header is not signed, so whoever copied the request can put anything in it.
  const replay = await send({ 'idempotency-key': 'something-else' });
  assert.equal(replay.status, 200);
  assert.equal((await replay.json()).duplicate, true);
});
