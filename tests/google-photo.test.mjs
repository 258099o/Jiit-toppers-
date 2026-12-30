import assert from 'node:assert/strict';
import test from 'node:test';
import { googlePhoto } from '../lib/auth/google-photo.mjs';

test('only a photo on Google’s own host is shown', () => {
  const photo = 'https://lh3.googleusercontent.com/a/abc=s96-c';
  assert.equal(googlePhoto(photo), photo);
  for (const bad of [null, undefined, 7, '', 'not a link', 'http://lh3.googleusercontent.com/a', 'https://googleusercontent.com.evil.example/a', 'https://evilgoogleusercontent.com/a', 'javascript:alert(1)', `https://lh3.googleusercontent.com/${'a'.repeat(500)}`]) {
    assert.equal(googlePhoto(bad), null, String(bad));
  }
});
