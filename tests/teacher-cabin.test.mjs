import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanCabin, teacherKey } from '../lib/rooms/free-rooms.mjs';

test('cabins are tidied and kept when they name a place', () => {
  assert.equal(cleanCabin('  FF-12,   ABB '), 'FF-12, ABB');
  assert.equal(cleanCabin('Faculty block, 2nd floor (near lift)'), 'Faculty block, 2nd floor (near lift)');
  assert.equal(cleanCabin('Room #214'), 'Room #214');
});

test('cabins that are not places are rejected', () => {
  assert.equal(cleanCabin(''), null);
  assert.equal(cleanCabin('x'), null);
  assert.equal(cleanCabin('---'), null);
  assert.equal(cleanCabin('https://example.com'), null);
  assert.equal(cleanCabin('call 9876543210'), null);
  assert.equal(cleanCabin('mail me@x.in'), null);
  assert.equal(cleanCabin('<script>'), null);
  assert.equal(cleanCabin('a'.repeat(61)), null);
});

test('a cabin is matched to its teacher whatever the title or spelling', () => {
  assert.equal(teacherKey('Dr. A. Sharma'), teacherKey('a sharma'));
});
