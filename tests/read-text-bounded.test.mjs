import test from 'node:test';
import assert from 'node:assert/strict';
import { readTextBounded } from '../lib/http/read-text-bounded.mjs';

test('reads exact UTF-8 request bytes within the configured limit', async () => {
  const request = new Request('https://example.test/webhook', {
    method: 'POST',
    body: JSON.stringify({ title: 'JIIT Toppers 🚀' }),
  });
  const result = await readTextBounded(request, 128);
  assert.equal(result.ok, true);
  assert.equal(result.value, JSON.stringify({ title: 'JIIT Toppers 🚀' }));
});

test('rejects declared oversized content before consuming the body', async () => {
  const request = new Request('https://example.test/webhook', {
    method: 'POST',
    headers: { 'content-length': '50000' },
    body: 'small',
  });
  assert.deepEqual(await readTextBounded(request, 32_000), { ok: false, reason: 'TOO_LARGE' });
});

test('rejects streamed bodies that exceed the limit without content-length', async () => {
  const request = new Request('https://example.test/webhook', {
    method: 'POST',
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(20));
        controller.enqueue(new Uint8Array(20));
        controller.close();
      },
    }),
    duplex: 'half',
  });
  assert.deepEqual(await readTextBounded(request, 32), { ok: false, reason: 'TOO_LARGE' });
});

test('rejects invalid UTF-8 rather than silently changing signed webhook bytes', async () => {
  const request = new Request('https://example.test/webhook', {
    method: 'POST',
    body: new Uint8Array([0xff, 0xfe]),
  });
  assert.deepEqual(await readTextBounded(request, 32), { ok: false, reason: 'INVALID_BODY' });
});
