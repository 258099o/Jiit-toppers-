import test from 'node:test';
import assert from 'node:assert/strict';
import { hackathonRequestLockKeys } from '../lib/hackathon-moderation.mjs';

test('same normalized title shares a lock even when date or organizer differs', () => {
  const first = hackathonRequestLockKeys({ title: 'AI Build Fest 2027', url: 'https://events.example.test/a' });
  const second = hackathonRequestLockKeys({ title: 'AI-Build Fest 2027', url: 'https://events.example.test/b' });
  assert.ok(first.includes('title:ai build fest 2027'));
  assert.ok(second.includes('title:ai build fest 2027'));
});

test('same canonical event URL shares a lock across query strings and www aliases', () => {
  const first = hackathonRequestLockKeys({ title: 'First title', url: 'https://www.events.example.test/event/123?ref=mail' });
  const second = hackathonRequestLockKeys({ title: 'Changed title', url: 'https://events.example.test/event/123?ref=feed' });
  assert.ok(first.includes('url:events.example.test/event/123'));
  assert.ok(second.includes('url:events.example.test/event/123'));
});

test('lock keys are deterministic and sorted to avoid advisory-lock deadlocks', () => {
  const keys = hackathonRequestLockKeys({ title: 'Build Day', url: 'https://events.example.test/build-day' });
  assert.deepEqual(keys, [...keys].sort());
  assert.deepEqual(keys, hackathonRequestLockKeys({ title: 'Build Day', url: 'https://events.example.test/build-day' }));
});
