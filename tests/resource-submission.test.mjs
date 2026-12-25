import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashResourceSubmission,
  isGoogleDriveUrl,
  isValidIdempotencyKey,
} from '../lib/resources/submission.mjs';

test('accepts HTTPS Google Drive and Docs URLs', () => {
  assert.equal(isGoogleDriveUrl('https://drive.google.com/file/d/abc/view'), true);
  assert.equal(isGoogleDriveUrl('https://docs.google.com/document/d/abc/edit'), true);
  assert.equal(isGoogleDriveUrl('https://DRIVE.GOOGLE.COM:443/open?id=abc'), true);
});

test('rejects insecure, lookalike, credentialed, and non-Google URLs', () => {
  for (const value of [
    'http://drive.google.com/file/d/abc',
    'https://drive.google.com.evil.example/file/d/abc',
    'https://notdrive.google.com/file/d/abc',
    'https://drive.google.com@evil.example/file/d/abc',
    'https://user:pass@drive.google.com/file/d/abc',
    'https://drive.google.com:8443/file/d/abc',
    'https://example.com/file/d/abc',
    'not a URL',
  ]) {
    assert.equal(isGoogleDriveUrl(value), false, value);
  }
});

test('accepts bounded idempotency keys using the supported character set', () => {
  assert.equal(isValidIdempotencyKey('retry-1234'), true);
  assert.equal(isValidIdempotencyKey('request:v2_ABC.123'), true);
  assert.equal(isValidIdempotencyKey('a'.repeat(80)), true);
  assert.equal(isValidIdempotencyKey('a'.repeat(100), 128), true);
  assert.equal(isValidIdempotencyKey('a'.repeat(100)), false);
});

test('rejects missing, short, long, or unsafe idempotency keys', () => {
  for (const value of [null, undefined, '', 'short', 'has spaces 123', 'a'.repeat(81), 'slash/unsafe']) {
    assert.equal(isValidIdempotencyKey(value), false, String(value));
  }
});

test('hashes identical submission payloads deterministically', () => {
  const payload = {
    semester: 3,
    subjectName: 'Signals and Systems',
    category: 'NOTE',
    links: [{ title: 'Lecture notes', url: 'https://drive.google.com/file/d/abc/view' }],
  };
  assert.equal(hashResourceSubmission(payload), hashResourceSubmission(payload));
  assert.match(hashResourceSubmission(payload), /^[a-f0-9]{64}$/);
});

test('changes the request hash when submission content changes', () => {
  const payload = {
    semester: 3,
    subjectName: 'Signals and Systems',
    category: 'NOTE',
    links: [{ title: 'Lecture notes', url: 'https://drive.google.com/file/d/abc/view' }],
  };
  const original = hashResourceSubmission(payload);
  assert.notEqual(hashResourceSubmission({ ...payload, semester: 4 }), original);
  assert.notEqual(hashResourceSubmission({ ...payload, subjectName: 'DBMS' }), original);
});
