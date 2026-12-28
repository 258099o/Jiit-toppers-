import assert from 'node:assert/strict';
import test from 'node:test';
import { runOnce } from '../lib/http/idempotency-core.mjs';

function memoryStore() {
  const rows = new Map();
  return {
    rows,
    async claim(key, claim) { if (rows.has(key)) return false; rows.set(key, { ...claim, status: null, body: null }); return true; },
    async read(key) { return rows.get(key) ?? null; },
    async finish(key, token, answer) { if (rows.get(key)?.token !== token) return false; Object.assign(rows.get(key), answer); return true; },
    async release(key, token) { if (rows.get(key)?.token === token) rows.delete(key); },
  };
}
const created = async () => ({ status: 201, body: { id: 1 } });

test('a retry gets the first answer and does not run again', async () => {
  const store = memoryStore();
  let runs = 0;
  const run = async () => { runs += 1; return created(); };
  const first = await runOnce({ store, key: 'k', token: 'a', requestHash: 'h', run });
  const second = await runOnce({ store, key: 'k', token: 'b', requestHash: 'h', run });
  assert.equal(runs, 1);
  assert.deepEqual([first.body, second.body, second.replay], [{ id: 1 }, { id: 1 }, true]);
});

test('two copies at the same moment create one thing', async () => {
  const store = memoryStore();
  let runs = 0;
  const run = async () => { runs += 1; await new Promise(resolve => setTimeout(resolve, 5)); return created(); };
  const answers = await Promise.all(['a', 'b'].map(token => runOnce({ store, key: 'k', token, requestHash: 'h', run })));
  assert.equal(runs, 1);
  assert.deepEqual(answers.map(answer => answer.status).sort(), [201, 409]);
});

test('a key cannot be reused for a different submission', async () => {
  const store = memoryStore();
  await runOnce({ store, key: 'k', token: 'a', requestHash: 'h', run: created });
  assert.equal((await runOnce({ store, key: 'k', token: 'b', requestHash: 'other', run: created })).body.error, 'IDEMPOTENCY_KEY_REUSED');
});

test('a rejected or failed attempt can be sent again', async () => {
  for (const status of [400, 429, 503]) {
    const store = memoryStore();
    await runOnce({ store, key: 'k', token: 'a', requestHash: 'h', run: async () => ({ status, body: {} }) });
    assert.equal((await runOnce({ store, key: 'k', token: 'b', requestHash: 'h', run: created })).status, 201);
  }
  const store = memoryStore();
  await assert.rejects(runOnce({ store, key: 'k', token: 'a', requestHash: 'h', run: async () => { throw new Error('x'); } }));
  assert.equal(store.rows.size, 0);
});

test('a finished submission is reported as finished even if remembering it fails', async () => {
  const store = { ...memoryStore(), finish: async () => { throw new Error('down'); } };
  assert.equal((await runOnce({ store, key: 'k', token: 'a', requestHash: 'h', run: created })).status, 201);
});

test('nothing runs when the store cannot be reached', async () => {
  let ran = false;
  const answer = await runOnce({ store: { claim: async () => { throw new Error('down'); } }, key: 'k', token: 'a', requestHash: 'h', run: async () => { ran = true; return created(); } });
  assert.deepEqual([answer.status, ran], [503, false]);
});
