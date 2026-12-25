import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeApiIssues } from '../lib/client/api-errors.mjs';

test('normalizes direct issue arrays and nested issue arrays', () => {
  assert.deepEqual(normalizeApiIssues({ issues: [{ path: ['links', 0, 'url'], message: 'Invalid URL' }] }), [
    { path: 'links.0.url', message: 'Invalid URL' },
  ]);
  assert.deepEqual(normalizeApiIssues({ details: { issues: [{ path: 'title', message: 'Required' }] } }), [
    { path: 'title', message: 'Required' },
  ]);
});

test('normalizes Zod flattened field and form errors', () => {
  assert.deepEqual(normalizeApiIssues({
    details: {
      formErrors: ['Invalid submission'],
      fieldErrors: { title: ['Required'], links: ['At least one link is required', 'Link is invalid'] },
    },
  }), [
    { path: 'title', message: 'Required' },
    { path: 'links', message: 'At least one link is required' },
    { path: 'links', message: 'Link is invalid' },
    { path: '', message: 'Invalid submission' },
  ]);
});

test('ignores malformed validation details and caps returned issues', () => {
  assert.deepEqual(normalizeApiIssues({ details: { fieldErrors: { title: [null, 42, '  '] } } }), []);
  const issues = Array.from({ length: 50 }, (_, index) => ({ path: ['field', index], message: 'Invalid' }));
  assert.equal(normalizeApiIssues({ issues }).length, 30);
});
