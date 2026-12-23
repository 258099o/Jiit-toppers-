import test from 'node:test';
import assert from 'node:assert/strict';
import { bookmarkletFor, parseHandoff } from '../lib/portal/handoff.mjs';

const b64url = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
const exp = Math.floor(Date.UTC(2027, 0, 1) / 1000);
const jwt = ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify({ exp })).toString('base64url'), 'c2lnbmF0dXJlLXZhbHVl'].join('.');
const good = { v: 1, token: jwt, clientId: 'JAYPEE', memberId: 'JIIT2100123', memberType: 'S', name: 'KAUSTUBH DUA', enrollmentNo: '9925012100', instituteId: '11IN1902J000001', instituteLabel: 'JIIT Noida' };

test('a session copied from the official portal is accepted', () => {
  const session = parseHandoff(`#jiit=${b64url(good)}`);
  assert.equal(session.token, jwt);
  assert.equal(session.memberId, 'JIIT2100123');
  assert.equal(session.enrollmentNo, '9925012100');
  assert.equal(session.expiresAt, new Date(exp * 1000).toISOString());
});

test('missing or malformed fields are rejected', () => {
  assert.equal(parseHandoff(''), null);
  assert.equal(parseHandoff('#other=1'), null);
  assert.equal(parseHandoff(`#jiit=${b64url({ ...good, v: 2 })}`), null);
  assert.equal(parseHandoff(`#jiit=${b64url({ ...good, token: 'short' })}`), null);
  assert.equal(parseHandoff(`#jiit=${b64url({ ...good, memberId: null })}`), null);
  assert.equal(parseHandoff(`#jiit=${b64url({ ...good, clientId: '<script>' })}`), null);
  assert.equal(parseHandoff('#jiit=not-base64-json-at-all-xxxxxxxx'), null);
});

test('the bookmark only runs on the JIIT portal and opens My JIIT', () => {
  const code = bookmarkletFor('https://jiittoppers.example');
  assert.ok(code.startsWith('javascript:'));
  assert.ok(code.includes("location.hostname!=='webportal.jiit.ac.in'"));
  assert.ok(code.includes('"https://jiittoppers.example/portal#jiit="'));
  assert.ok(!code.includes('fetch('));
});

test('the bookmark output round-trips into a session', () => {
  const store = { Token: jwt, clientid: 'JAYPEE', userid: 'JIIT2100123', membertype: 'S', name: 'Kaustubh Dua', enrollmentno: '9925012100', instituteid: '11IN1902J000001', institutename: 'JIIT Noida' };
  let opened = null;
  const run = new Function('sessionStorage', 'location', 'window', 'alert', 'btoa', 'unescape', 'encodeURIComponent',
    bookmarkletFor('https://jt.example').slice('javascript:'.length));
  run({ getItem: k => store[k] ?? null }, { hostname: 'webportal.jiit.ac.in' }, { open: u => { opened = u; return {}; } }, () => { throw new Error('alerted'); }, globalThis.btoa, globalThis.unescape, encodeURIComponent);
  assert.ok(opened.startsWith('https://jt.example/portal#jiit='));
  const session = parseHandoff(new URL(opened).hash);
  assert.equal(session.memberId, 'JIIT2100123');
  assert.equal(session.name, 'Kaustubh Dua');

  let alerted = false;
  run({ getItem: () => null }, { hostname: 'example.com' }, { open: () => { throw new Error('opened'); } }, () => { alerted = true; }, globalThis.btoa, globalThis.unescape, encodeURIComponent);
  assert.equal(alerted, true);
});

test('the session carries what the portal needs to extend it', () => {
  const session = parseHandoff(`#jiit=${b64url({ ...good, username: '9924103000', tokenDate: 'Tue Dec 22 2026 13:49:00 GMT+0530 (India Standard Time)' })}`);
  assert.equal(session?.username, '9924103000');
  assert.match(session?.tokenDate ?? '', /^Tue Dec 22 2026/);
  const bookmark = bookmarkletFor('https://example.test');
  assert.ok(bookmark.includes("s.getItem('Username')") && bookmark.includes("s.getItem('tokendate')"));
});
