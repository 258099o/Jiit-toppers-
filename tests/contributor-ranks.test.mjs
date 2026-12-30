import test from 'node:test';
import assert from 'node:assert/strict';
import { indiaMonth, milestone, podium } from '../lib/resources/ranks.mjs';

test('monthly contributors reset at midnight IST across a year boundary', () => {
  const boundary = new Date('2027-01-01T00:00:00+05:30');
  assert.deepEqual(indiaMonth(new Date(+boundary - 1)).lt, boundary);
  assert.deepEqual(indiaMonth(boundary), { gte: boundary, lt: new Date('2027-02-01T00:00:00+05:30') });
});
test('tied contributors share a podium position, with no badge at zero', () => {
  const scores = [9, 9, 4, 3];
  assert.deepEqual([9,4,3,0].map(n => podium(n, scores)), [1,3,null,null]);
});
test('milestones use approved totals', () => {
  assert.deepEqual([0,1,4,5,10,25].map(milestone),
    [null, 'Contributor', 'Contributor', 'Regular contributor', 'Study guide', 'Vault mentor']);
});
