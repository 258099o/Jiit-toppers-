import test from 'node:test';
import assert from 'node:assert/strict';
import { excerpt, orderReplies, replyIdOf, replyVoteId } from '../lib/community/votes.mjs';
import { subjectSections } from '../lib/vault/overview.mjs';

test('reply votes never mix with file votes', () => {
  assert.equal(replyIdOf(replyVoteId('abc')), 'abc');
  for (const id of ['s_abc', 'd_abc', 'c_abc', 'p_abc']) assert.equal(replyIdOf(id), null);
});

test('the accepted answer leads, then the most helpful, then the oldest', () => {
  const replies = [{ id: 'a', createdAt: '2027-01-01', helpful: 0 }, { id: 'b', createdAt: '2027-01-02', helpful: 4 }, { id: 'c', createdAt: '2027-01-03', helpful: 1 }];
  assert.deepEqual(orderReplies(replies, { acceptedId: 'c', byHelpful: true }).map(r => r.id), ['c', 'b', 'a']);
  assert.deepEqual(orderReplies(replies).map(r => r.id), ['a', 'b', 'c']);
});

test('an excerpt is one line, cut at a word', () => {
  assert.equal(excerpt('Hi\n\n there '), 'Hi there');
  const cut = excerpt('word '.repeat(80));
  assert.ok(cut.length <= 155 && cut.endsWith('word…'));
});

test('a subject always lists the main sections, empty or not', () => {
  const sections = subjectSections([{ kind: 'NOTE', items: [1, 2] }, { kind: 'LAB', items: [1] }]);
  assert.equal(sections.find(s => s.kind === 'NOTE').count, 2);
  assert.equal(sections.find(s => s.kind === 'SYLLABUS').count, 0);
  assert.equal(sections.at(-1).kind, 'LAB');
});

test('an enrolment number is tidied, may be empty, and nonsense is refused', async () => {
  const { cleanEnrolment } = await import('../lib/profile/enrolment.mjs');
  assert.equal(cleanEnrolment(' 2310-3001 '), '23103001');
  assert.equal(cleanEnrolment(''), '');
  for (const bad of ['abc', 'abcdefgh', '<b>12345', '1'.repeat(30)]) assert.equal(cleanEnrolment(bad), null);
});
