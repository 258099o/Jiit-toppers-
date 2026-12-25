import test from 'node:test';
import assert from 'node:assert/strict';
import { createClassroomResource } from '../lib/classroom/client-resource.mjs';

const success = { status: 'ok', courses: [{ id: '1', name: 'Maths' }], work: [], announcements: [] };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const deferred = () => {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
};

test('no Classroom request for unavailable auth or configuration', async () => {
  let calls = 0;
  for (const status of ['signed-out', 'unconfigured', 'error']) {
    const resource = createClassroomResource(status, { fetcher: async () => { calls++; return json(success); } });
    assert.deepEqual(await resource.load(), { status });
    assert.deepEqual(await resource.load(true), { status });
  }
  assert.equal(calls, 0);
});

test('concurrent widgets and subsequent mounts reuse one request within the freshness window', async () => {
  let calls = 0;
  let clock = 0;
  const gate = deferred();
  const resource = createClassroomResource('available', {
    now: () => clock, maxAge: 100,
    fetcher: async (url, options) => {
      assert.equal(url, '/api/classroom');
      assert.equal(options.cache, 'no-store');
      calls++;
      await gate.promise;
      return json(success);
    },
  });
  const notifications = [];
  const unsubscribe = resource.subscribe(() => notifications.push(resource.getSnapshot()));
  const first = resource.load();
  assert.equal(resource.load(), first);
  assert.equal(resource.load(true), first);
  gate.resolve();
  assert.deepEqual(await first, success);
  assert.deepEqual(await resource.load(), success);
  assert.equal(calls, 1);
  assert.deepEqual(notifications, [success]);
  unsubscribe();
  clock = 101;
  await resource.load();
  assert.equal(calls, 2);
  assert.equal(notifications.length, 1);
});

test('HTTP failure, malformed JSON and network failure remain retryable errors', async () => {
  const responses = [
    () => json({ error: 'AUTH_UNAVAILABLE' }, 503),
    () => json({ status: 'ok', courses: [], work: [] }),
    () => new Response('Not JSON'),
    () => { throw new Error('offline'); },
    () => json(success),
  ];
  let calls = 0;
  const resource = createClassroomResource('available', { fetcher: async () => responses[calls++]() });
  assert.deepEqual(await resource.load(), { status: 'error' });
  assert.deepEqual(await resource.load(), { status: 'error' });
  assert.equal(calls, 1);
  for (let i = 0; i < 3; i++) assert.deepEqual(await resource.load(true), { status: 'error' });
  assert.deepEqual(await resource.load(true), success);
  assert.equal(calls, 5);
});

test('signed-out, disconnected and expired states are distinct from outages', async () => {
  for (const [status, response] of [
    ['signed-out', () => json({ error: 'AUTH_REQUIRED' }, 401)],
    ['unconfigured', () => json({ status: 'unconfigured' })],
    ['disconnected', () => json({ status: 'disconnected' })],
    ['expired', () => json({ status: 'expired' })],
  ]) {
    const resource = createClassroomResource('available', { fetcher: async () => response() });
    assert.deepEqual(await resource.load(), { status });
  }
});

test('disconnect clears data, cancels an in-flight read and ignores its late response', async () => {
  const gate = deferred();
  let signal;
  const resource = createClassroomResource('available', {
    fetcher: async (url, options) => {
      if (url.endsWith('/disconnect')) return json({ ok: true });
      signal = options.signal;
      await gate.promise;
      return json(success);
    },
  });
  const read = resource.load();
  await Promise.resolve();
  const disconnect = resource.disconnect();
  assert.equal(signal.aborted, true);
  assert.equal(resource.load(true), disconnect);
  assert.deepEqual(await disconnect, { status: 'disconnected' });
  gate.resolve();
  await read;
  assert.deepEqual(resource.getSnapshot(), { status: 'disconnected' });
});

test('failed disconnect does not falsely claim success', async () => {
  const resource = createClassroomResource('available', {
    fetcher: async url => url.endsWith('/disconnect') ? json({ error: 'offline' }, 503) : json(success),
  });
  await resource.load();
  assert.deepEqual(await resource.disconnect(), { status: 'error' });
  assert.deepEqual(await resource.load(true), success);
});

test('different layout instances never share private data', async () => {
  const first = createClassroomResource('available', { fetcher: async () => json(success) });
  const second = createClassroomResource('available', { fetcher: async () => json({ status: 'disconnected' }) });
  await first.load();
  assert.deepEqual(second.getSnapshot(), { status: 'loading' });
  await second.load();
  assert.deepEqual(first.getSnapshot(), success);
  assert.deepEqual(second.getSnapshot(), { status: 'disconnected' });
});
