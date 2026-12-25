import test from 'node:test';
import assert from 'node:assert/strict';
import { parseResourcesPagination } from '../lib/resources/pagination.mjs';

const params = values => new URLSearchParams(values);

test('resource pagination uses safe defaults for missing or malformed values', () => {
  assert.deepEqual(parseResourcesPagination(params({})), { page: 1, limit: 200, skip: 0 });
  assert.deepEqual(parseResourcesPagination(params({ page: '-2', limit: '2.5' })), { page: 1, limit: 200, skip: 0 });
  assert.deepEqual(parseResourcesPagination(params({ page: '1e9', limit: '0' })), { page: 1, limit: 200, skip: 0 });
  assert.deepEqual(parseResourcesPagination(params({ page: 'nope', limit: 'Infinity' })), { page: 1, limit: 200, skip: 0 });
});

test('resource pagination accepts valid integers and caps the page size', () => {
  assert.deepEqual(parseResourcesPagination(params({ page: '3', limit: '50' })), { page: 3, limit: 50, skip: 100 });
  assert.deepEqual(parseResourcesPagination(params({ page: '2', limit: '9999' })), { page: 2, limit: 200, skip: 200 });
});

test('resource pagination prevents unsafe integers and offsets above the configured ceiling', () => {
  assert.deepEqual(parseResourcesPagination(params({ page: '9007199254740992', limit: '100' })), { page: 1, limit: 100, skip: 0 });
  assert.deepEqual(parseResourcesPagination(params({ page: '999999999999', limit: '200' })), { page: 501, limit: 200, skip: 100000 });
  assert.deepEqual(parseResourcesPagination(params({ page: '9007199254740991', limit: '1' })), { page: 100001, limit: 1, skip: 100000 });
});
