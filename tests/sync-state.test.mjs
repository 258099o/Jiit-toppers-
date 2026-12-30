import assert from 'node:assert/strict';
import test from 'node:test';
import { SYNC_BATCH_BYTES, decide, markSaved, noteChanges, planPush } from '../lib/sync/state.mjs';

const device = (values = {}, meta = {}) => {
  const store = { ...values };
  return { store, read: key => store[key] ?? null, meta: { userId: 'u', known: {}, dirty: {}, lastSync: 0, ...meta } };
};

test('an edit whose upload failed is not replaced by the older account copy', () => {
  const d = device({ a: 'new' }, { known: { a: { raw: 'old', at: 100 } }, lastSync: 100 });
  noteChanges(d.meta, ['a'], d.read, 200);
  const { batches } = planPush(d.meta, ['a'], d.read, 200, 1000);
  assert.equal(batches[0][0].updatedAt, 200);
  // The upload fails here, so nothing is marked as saved.
  assert.equal(decide(d.meta, 'a', 'new', { key: 'a', value: 'old', updatedAt: 100 }), 'keep');
  assert.equal(planPush(d.meta, ['a'], d.read, 900, 1000).batches[0][0].updatedAt, 200);
});

test('a later edit on another device beats an earlier offline edit', () => {
  const d = device({ a: 'phone' }, { known: { a: { raw: 'old', at: 100 } }, lastSync: 100 });
  noteChanges(d.meta, ['a'], d.read, 200);
  noteChanges(d.meta, ['a'], d.read, 5000);
  assert.equal(decide(d.meta, 'a', 'phone', { key: 'a', value: 'laptop', updatedAt: 300 }), 'take');
});

test('the account wins over data that was here before the first sync', () => {
  const d = device({ a: 'someone' });
  assert.equal(noteChanges(d.meta, ['a'], d.read, 200), true);
  assert.equal(decide(d.meta, 'a', 'someone', { key: 'a', value: 'mine', updatedAt: 1 }), 'take');
});

test('one oversized item does not stop the rest from syncing', () => {
  const d = device({ big: 'x'.repeat(50), a: '1' });
  const plan = planPush(d.meta, ['big', 'a'], d.read, 10, 20);
  assert.deepEqual(plan.tooLarge, ['big']);
  assert.deepEqual(plan.batches.flat().map(i => i.key), ['a']);
});

test('a large first sync is split into requests under the limit', () => {
  const values = Object.fromEntries(['a', 'b', 'c', 'd'].map(k => [k, 'x'.repeat(190_000)]));
  const d = device(values);
  const { batches } = planPush(d.meta, Object.keys(values), d.read, 10, 200_000);
  assert.equal(batches.length, 2);
  for (const batch of batches) assert.ok(JSON.stringify(batch).length <= SYNC_BATCH_BYTES + 100);
});

test('a change made while saving stays waiting', () => {
  const d = device({ a: 'one' }, { lastSync: 5 });
  noteChanges(d.meta, ['a'], d.read, 10);
  const { batches } = planPush(d.meta, ['a'], d.read, 10, 100);
  d.store.a = 'two';
  noteChanges(d.meta, ['a'], d.read, 20);
  markSaved(d.meta, batches[0]);
  assert.equal(d.meta.dirty.a.at, 20);
  assert.equal(planPush(d.meta, ['a'], d.read, 30, 100).batches[0][0].value, 'two');
});

test('a removal is synced, and undoing a change leaves nothing to save', () => {
  const d = device({}, { known: { a: { raw: 'v', at: 1 } }, lastSync: 1 });
  assert.equal(noteChanges(d.meta, ['a'], d.read, 10), true);
  assert.equal(planPush(d.meta, ['a'], d.read, 10, 100).batches[0][0].value, null);
  d.store.a = 'v';
  assert.equal(noteChanges(d.meta, ['a'], d.read, 20), false);
  assert.deepEqual(d.meta.dirty, {});
});
