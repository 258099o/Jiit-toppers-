import test from 'node:test';
import assert from 'node:assert/strict';
import { extractQuestions, looksLikePractice, sameSubject } from '../lib/study/questions.mjs';

const SHEET = `Jaypee Institute of Information Technology
Tutorial 4 - Probability and Statistics
Max Marks: 20
Q1. A fair die is rolled twice. Find the probability that the sum is 8.
Q2) Two cards are drawn from a pack of 52 without replacement.
(a) Find the probability both are aces.
(b) Find the probability neither is a king.
Question 3 State and prove Bayes' theorem.
4. The mean of a binomial distribution is 4 and its variance is 3. Find n and p.
Page 2
5) ok`;

test('pulls numbered questions out of a tutorial sheet, keeping sub-parts', () => {
  const qs = extractQuestions(SHEET, 'tut4');
  assert.deepEqual(qs.map(q => q.number), [1, 2, 3, 4]);
  assert.equal(qs[0].text, 'A fair die is rolled twice. Find the probability that the sum is 8.');
  assert.match(qs[1].text, /without replacement\. \(a\) Find the probability both are aces\. \(b\) Find/);
  assert.equal(qs[2].text, "State and prove Bayes' theorem.");
  assert.equal(new Set(qs.map(q => q.id)).size, 4);
});

test('falls back to question sentences in unnumbered text, and ignores noise', () => {
  const qs = extractQuestions('Revise chapter 3. What is the difference between a process and a thread? Also, why is paging used in operating systems? Thanks.');
  assert.equal(qs.length, 2);
  assert.deepEqual(extractQuestions('hello\nthere'), []);
});

test('spots practice material and matches courses to subjects', () => {
  assert.ok(looksLikePractice('Tutorial Sheet 3'));
  assert.ok(looksLikePractice('PYQ T2 2025'));
  assert.ok(!looksLikePractice('Welcome to the course'));
  assert.ok(sameSubject('Probability and Random Processes (B1-B4)', 'Probability and Random Processes'));
  assert.ok(sameSubject('DBMS', 'dbms'));
  assert.ok(!sameSubject('Data Structures', 'Probability Theory'));
});
