import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRevisionPlan } from '../lib/revision-plan.mjs';

test('spreads topics before the exam and reserves the last day for a mock', () => {
  const plan = buildRevisionPlan({ topics: ['Arrays', 'Trees', 'Graphs'], startDate: '2027-03-01', examDate: '2027-03-11' });
  assert.equal(plan.ok, true);
  const learn = plan.days.flatMap(day => day.items.filter(item => item.kind === 'learn').map(item => ({ date: day.date, topic: item.topic })));
  assert.deepEqual(learn, [
    { date: '2027-03-01', topic: 'Arrays' },
    { date: '2027-03-02', topic: 'Trees' },
    { date: '2027-03-03', topic: 'Graphs' },
  ]);
  const last = plan.days.at(-1);
  assert.equal(last.date, '2027-03-10');
  assert.equal(last.items[0].kind, 'mock');
});

test('schedules spaced reviews only before the mock day', () => {
  const plan = buildRevisionPlan({ topics: ['Arrays'], startDate: '2027-03-01', examDate: '2027-03-06' });
  const reviews = plan.days.filter(day => day.items.some(item => item.kind === 'review')).map(day => day.date);
  // +1 (03-02) and +3 (03-04) fit; +7 would be after the exam.
  assert.deepEqual(reviews, ['2027-03-02', '2027-03-04']);
});

test('packs multiple topics per day when time is short', () => {
  const plan = buildRevisionPlan({ topics: ['a', 'b', 'c', 'd', 'e'], startDate: '2027-03-01', examDate: '2027-03-04' });
  const first = plan.days.find(day => day.date === '2027-03-01');
  assert.equal(first.items.filter(item => item.kind === 'learn').length, 3);
});

test('rejects empty topics, bad dates and exams that are too close', () => {
  assert.deepEqual(buildRevisionPlan({ topics: [' '], startDate: '2027-03-01', examDate: '2027-03-10' }), { ok: false, reason: 'NO_TOPICS' });
  assert.deepEqual(buildRevisionPlan({ topics: ['a'], startDate: 'nope', examDate: '2027-03-10' }), { ok: false, reason: 'INVALID_DATE' });
  assert.deepEqual(buildRevisionPlan({ topics: ['a'], startDate: '2027-03-09', examDate: '2027-03-10' }), { ok: false, reason: 'TOO_CLOSE' });
});
