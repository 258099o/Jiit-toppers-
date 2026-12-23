import test from 'node:test';
import assert from 'node:assert/strict';
import { asFlashcard, definitions, makeQuiz, sentencesOf } from '../lib/study/quiz.mjs';

const NOTES = `
# Data structures
A stack is a linear data structure that follows last in, first out order.
A queue is a linear data structure that follows first in, first out order.
Hashing: mapping keys to positions in a table using a hash function.
Recursion means a function calling itself on a smaller input until a base case.
The traversal of a binary tree visits every node exactly once.
A heap is a complete binary tree that satisfies the heap property.
Dynamic programming stores the answers of overlapping subproblems to avoid repeated work.
`;

test('finds the terms notes define', () => {
  const terms = definitions(sentencesOf(NOTES)).map(d => d.term);
  for (const t of ['stack', 'queue', 'Hashing', 'Recursion', 'heap']) assert.ok(terms.includes(t), `missing ${t}`);
});

test('makes well-formed questions, the same ones every time', () => {
  const quiz = makeQuiz(NOTES, 6);
  assert.ok(quiz.length >= 5, `only ${quiz.length} questions`);
  for (const q of quiz) {
    assert.ok(q.options.length >= 3 && q.options.length <= 4);
    assert.equal(new Set(q.options.map(o => o.toLowerCase())).size, q.options.length, 'duplicate options');
    assert.ok(q.answer >= 0 && q.answer < q.options.length);
    assert.ok(q.prompt.length > 10);
  }
  const define = quiz.find(q => q.kind === 'define');
  assert.ok(define);
  assert.deepEqual(makeQuiz(NOTES, 6), quiz);
  assert.equal(new Set(quiz.map(q => q.id)).size, quiz.length);
});

test('too little text gives no questions instead of bad ones', () => {
  assert.deepEqual(makeQuiz('hello world'), []);
});

test('a missed question becomes a flashcard with the answer on the back', () => {
  const q = { id: 'x', kind: 'define', prompt: 'Which term matches: “LIFO order”?', options: ['Queue', 'Stack'], answer: 1, why: 'Stack: LIFO order.' };
  assert.deepEqual(asFlashcard(q), { front: 'Which term matches: “LIFO order”?', back: 'Stack · Stack: LIFO order.' });
});
