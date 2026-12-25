import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashResourceSubmission,
  isGoogleDriveUrl,
  isPrismaUniqueConstraintError,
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

test('validates idempotency keys against length and character constraints', () => {
  assert.equal(isValidIdempotencyKey('request-1234'), true);
  assert.equal(isValidIdempotencyKey('ab_cd:ef.123'), true);
  assert.equal(isValidIdempotencyKey('short'), false);
  assert.equal(isValidIdempotencyKey('x'.repeat(129)), false);
  assert.equal(isValidIdempotencyKey('a'.repeat(100)), true);
  assert.equal(isValidIdempotencyKey('a'.repeat(100), 80), false);
  assert.equal(isValidIdempotencyKey('invalid key 123'), false);
  assert.equal(isValidIdempotencyKey(''), false);
  assert.equal(isValidIdempotencyKey(null), false);
});

test('submission hashes are stable for identical normalized payloads', () => {
  const payload = {
    semester: 3,
    subjectName: 'Signals and Systems',
    category: 'NOTE',
    links: [{ title: 'Lecture notes', url: 'https://drive.google.com/file/d/abc/view' }],
  };
  assert.equal(hashResourceSubmission(payload), hashResourceSubmission(payload));
  assert.match(hashResourceSubmission(payload), /^[a-f0-9]{64}$/);
});

test('submission hashes change when a submitted field changes', () => {
  const payload = {
    semester: 3,
    subjectName: 'Signals and Systems',
    category: 'NOTE',
    links: [{ title: 'Lecture notes', url: 'https://drive.google.com/file/d/abc/view' }],
  };
  const original = hashResourceSubmission(payload);
  assert.notEqual(hashResourceSubmission({ ...payload, semester: 4 }), original);
  assert.notEqual(hashResourceSubmission({ ...payload, subjectName: 'DBMS' }), original);
  assert.notEqual(hashResourceSubmission({
    ...payload,
    links: [{ ...payload.links[0], title: 'Updated notes' }],
  }), original);
});

test('recognizes Prisma unique-constraint errors without trusting arbitrary values', () => {
  assert.equal(isPrismaUniqueConstraintError({ code: 'P2002' }), true);
  assert.equal(isPrismaUniqueConstraintError({ code: 'P2025' }), false);
  assert.equal(isPrismaUniqueConstraintError(null), false);
  assert.equal(isPrismaUniqueConstraintError('P2002'), false);
});
