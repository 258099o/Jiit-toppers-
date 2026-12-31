import test from 'node:test';
import assert from 'node:assert/strict';
import { flattenReplies } from '../lib/community/reply-tree.mjs';
import { discussionCreateSchema, discussionVoteSchema, replyCreateSchema, replyUpdateSchema } from '../lib/validation/platform.mjs';

test('post votes accept only up, down and clear; identity and arbitrary numbers are rejected', () => {
  for (const value of [-1, 0, 1]) assert.equal(discussionVoteSchema.safeParse({ value }).success, true);
  for (const value of [-2, 2, 0.5, '1', null]) assert.equal(discussionVoteSchema.safeParse({ value }).success, false);
  assert.equal(discussionVoteSchema.safeParse({ value: 1, userId: 'another' }).success, false);
});
test('campus posts and optional valid reply parents are accepted; edits cannot reparent replies', () => {
  assert.equal(discussionCreateSchema.safeParse({ title: 'Campus club meeting', body: 'Everyone is invited to the meeting.', category: 'CAMPUS', tags: [] }).success, true);
  assert.equal(replyCreateSchema.safeParse({ body: 'Hello!', parentId: 'reply1234' }).success, true);
  assert.equal(replyCreateSchema.safeParse({ body: 'Hello!', parentId: 'bad id' }).success, false);
  assert.equal(replyUpdateSchema.safeParse({ body: 'Hello!', parentId: 'reply1234' }).success, false);
});
test('nested replies follow parent order, preserve orphans and cap visual depth', () => {
  const replies = [
    {id:'b', parentId:'a'}, {id:'d',parentId:'c'}, {id:'a',parentId:null}, {id:'c',parentId:'b'},
    {id:'e',parentId:'d'}, {id:'f',parentId:'missing'}, {id:'g',parentId:'h'}, {id:'h',parentId:'g'},
  ];
  assert.deepEqual(flattenReplies(replies).map(({reply, depth}) => [reply.id,depth]), [['a',0],['b',1],['c',2],['d',3],['e',3],['f',0],['g',0],['h',1]]);
});
