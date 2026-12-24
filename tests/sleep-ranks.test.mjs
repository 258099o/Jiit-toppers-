import assert from 'node:assert/strict';
import test from 'node:test';
import { bedtimesFor, clock, firstClassStart, wakeTimesFrom } from '../lib/sleep/plan.mjs';
import { rankFor, weekStart, weeklyQuests } from '../lib/study/ranks.mjs';

test('firstClassStart picks the earliest class of the day', () => {
  const slots = [{ day: 2, start: '10:00' }, { day: 2, start: '09:00' }, { day: 3, start: '08:00' }];
  assert.equal(firstClassStart(slots, 2), 540);
  assert.equal(firstClassStart(slots, 5), null);
});

test('bedtimesFor counts back whole cycles from the wake-up time', () => {
  const plan = bedtimesFor(9 * 60, { readyMinutes: 45 });
  assert.equal(plan.wake, '08:15');
  assert.deepEqual(plan.options.map((o) => o.bedtime), ['23:00', '00:30', '02:00']);
  assert.equal(plan.options[0].hours, 9);
});

test('wakeTimesFrom adds the time to fall asleep and whole cycles', () => {
  assert.deepEqual(wakeTimesFrom(23 * 60).map((o) => o.wake), ['05:15', '06:45', '08:15']);
  assert.equal(clock(-30), '23:30');
});

test('rankFor moves up with total study hours', () => {
  assert.equal(rankFor([]).current.name, 'Page');
  const log = [{ subject: 'DS', minutes: 6 * 60, date: '2026-12-01' }];
  const rank = rankFor(log);
  assert.equal(rank.current.name, 'Squire');
  assert.equal(rank.next.name, 'Knight');
  assert.equal(rank.hoursToNext, 14);
});

test('weeklyQuests only counts this week', () => {
  assert.equal(weekStart('2026-12-23'), '2026-12-21');
  const log = [
    { subject: 'DS', minutes: 60, date: '2026-12-20' },
    { subject: 'DS', minutes: 55, date: '2026-12-21' },
    { subject: 'Maths', minutes: 30, date: '2026-12-22' },
  ];
  const quests = Object.fromEntries(weeklyQuests(log, '2026-12-23').map((q) => [q.id, q]));
  assert.equal(quests.days.value, 2);
  assert.equal(quests.subjects.value, 2);
  assert.equal(quests.deep.done, true);
  assert.equal(quests.hours.value, 1);
});
