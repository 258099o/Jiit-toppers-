import test from 'node:test';
import assert from 'node:assert/strict';
import { searchCacheKey } from '../lib/server/search-cache-key.mjs';

test('search cache keys normalize case and surrounding whitespace', () => {
  assert.equal(searchCacheKey('  DBMS Notes ', true), searchCacheKey('dbms notes', true));
});

test('search cache keys isolate signed-in and public result sets', () => {
  assert.notEqual(searchCacheKey('dbms', true), searchCacheKey('dbms', false));
});

test('search cache keys do not expose the original query', () => {
  const key = searchCacheKey('private-looking-query', true);
  assert.equal(key.includes('private-looking-query'), false);
  assert.match(key, /^search:v1:signed-in:[a-f0-9]{64}$/);
});
