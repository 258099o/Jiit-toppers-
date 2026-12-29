import test from 'node:test';
import assert from 'node:assert/strict';
import { papersHref, readPaperFilters } from '../lib/vault/papers.mjs';

test('filters come from the address and nonsense is ignored', () => {
  assert.deepEqual(readPaperFilters({ q: '  data  ', subject: 'data-structures', semester: '3', year: '2024', page: '2' }), { q: 'data', subject: 'data-structures', semester: 3, year: 2024, page: 2 });
  assert.deepEqual(readPaperFilters({ q: ' ', subject: '../etc', semester: '9', year: '1.5', exam: 'constructor', sort: 'x', page: '-1' }), {});
  assert.deepEqual(readPaperFilters(), {});
});

test('a repeated parameter uses its first value and a long search is cut', () => {
  assert.equal(readPaperFilters({ semester: ['4', '5'] }).semester, 4);
  assert.equal(readPaperFilters({ q: 'a'.repeat(200) }).q.length, 80);
});

test('the address round-trips and leaves out page one', () => {
  const filters = { q: 'os & networks', semester: 5, year: 2023, page: 3 };
  assert.deepEqual(readPaperFilters(Object.fromEntries(new URL(papersHref(filters), 'https://x.test').searchParams)), filters);
  assert.equal(papersHref({ page: 1 }), '/papers');
  assert.equal(papersHref(), '/papers');
});
