import test from 'node:test';
import assert from 'node:assert/strict';
import { dueCards, deckStats, parseCards, review } from '../lib/study/leitner.mjs';
import { logSession, minutesBySubject, streak } from '../lib/study/focus.mjs';

let n = 0;
const id = () => `c${(n += 1)}`;

test('parses "question | answer" lines and skips the rest', () => {
  const cards = parseCards('What is a stack? | LIFO list\nno separator here\nBig-O of binary search - O(log n)', 'DSA', '2026-12-22', id);
  assert.deepEqual(cards.map(c => [c.front, c.back, c.box, c.due, c.deck]), [
    ['What is a stack?', 'LIFO list', 1, '2026-12-22', 'DSA'],
    ['Big-O of binary search', 'O(log n)', 1, '2026-12-22', 'DSA'],
  ]);
});

test('Leitner review: known cards move up and wait longer; missed go back to box 1', () => {
  const card = { id: 'x', deck: 'D', front: 'f', back: 'b', box: 1, due: '2026-12-22' };
  const up = review(card, true, '2026-12-22');
  assert.deepEqual([up.box, up.due], [2, '2026-12-25']);
  const down = review({ ...up, box: 4 }, false, '2026-12-25');
  assert.deepEqual([down.box, down.due], [1, '2026-12-26']);
  const top = review({ ...card, box: 5 }, true, '2026-12-22');
  assert.equal(top.box, 5);
});

test('due cards and deck stats', () => {
  const cards = [
    { id: 'a', deck: 'DSA', front: '', back: '', box: 1, due: '2026-12-20' },
    { id: 'b', deck: 'DSA', front: '', back: '', box: 4, due: '2026-12-30' },
    { id: 'c', deck: 'OS', front: '', back: '', box: 2, due: '2026-12-22' },
  ];
  assert.deepEqual(dueCards(cards, '2026-12-22').map(c => c.id), ['a', 'c']);
  assert.deepEqual(dueCards(cards, '2026-12-22', 'OS').map(c => c.id), ['c']);
  assert.deepEqual(deckStats(cards, '2026-12-22'), [
    { deck: 'DSA', total: 2, due: 1, mastered: 1 },
    { deck: 'OS', total: 1, due: 1, mastered: 0 },
  ]);
});

test('focus log: totals per subject over a week and the day streak', () => {
  let log = [];
  for (const [subject, minutes, date] of [['DSA', 25, '2026-12-20'], ['DSA', 50, '2026-12-21'], ['OS', 25, '2026-12-22'], ['OS', 0.2, '2026-12-22'], ['Maths', 30, '2026-12-01']]) log = logSession(log, { subject, minutes, date });
  assert.equal(log.length, 4);
  assert.deepEqual(minutesBySubject(log, '2026-12-22'), [{ subject: 'DSA', minutes: 75 }, { subject: 'OS', minutes: 25 }]);
  assert.equal(streak(log, '2026-12-22'), 3);
  assert.equal(streak(log, '2026-12-23'), 3);
  assert.equal(streak(log, '2026-12-25'), 0);
});
