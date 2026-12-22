import test from 'node:test';
import assert from 'node:assert/strict';
import { emailDomain, isCollegeEmail, parseDomains } from '../lib/auth/college-email.mjs';

test('JIIT addresses are recognised, including the mail subdomain', () => {
  assert.equal(isCollegeEmail('9921103001@mail.jiit.ac.in'), true);
  assert.equal(isCollegeEmail('Someone@JIIT.ac.in '), true);
});

test('look-alike and malformed addresses are not college email', () => {
  for (const email of ['a@gmail.com', 'a@evil-jiit.ac.in', 'a@jiit.ac.in.evil.com', 'a@notjiit.ac.in', 'jiit.ac.in', '@jiit.ac.in', 'a@', '', null, 'a@mail.jiit.ac.in@gmail.com']) {
    assert.equal(isCollegeEmail(email), false, String(email));
  }
});

test('the domain list is configurable and validated', () => {
  assert.deepEqual(parseDomains(' @JIIT.ac.in, jiet.ac.in ,bad domain,'), ['jiit.ac.in', 'jiet.ac.in']);
  assert.deepEqual(parseDomains(''), ['jiit.ac.in']);
  assert.equal(isCollegeEmail('x@jiet.ac.in', parseDomains('jiit.ac.in,jiet.ac.in')), true);
  assert.equal(emailDomain('X@Mail.JIIT.ac.in'), 'mail.jiit.ac.in');
});
