import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_FILE_BYTES, fileProblem, isDriveLink, shareFormErrors, shareMessage } from '../lib/resources/share-form.mjs';

const link = (title, url) => ({ title, url });
const drive = 'https://drive.google.com/file/d/abc/view';

test('only plain https Drive and Docs links are accepted', () => {
  assert.equal(isDriveLink(drive), true);
  assert.equal(isDriveLink('https://docs.google.com/document/d/a'), true);
  for (const bad of ['http://drive.google.com/a', 'https://drive.google.com.evil.test/a', 'https://me:pw@drive.google.com/a', 'https://drive.google.com:8443/a', 'javascript:alert(1)', 'drive']) assert.equal(isDriveLink(bad), false, bad);
});

test('each field gets its own message', () => {
  assert.deepEqual(Object.keys(shareFormErrors({ subject: ' ', links: [link('', '')], files: [] })), ['subject', 'title-0', 'url-0']);
  assert.deepEqual(shareFormErrors({ subject: 'DSA', links: [link('Unit 1', drive)], files: [] }), {});
  assert.match(shareFormErrors({ subject: 'DSA', links: [link('a', drive), link('b', drive)], files: [] })['url-1'], /already/);
});

test('files replace the links, and are checked by kind and size', () => {
  const pdf = { name: 'a.pdf', size: 10 };
  assert.deepEqual(shareFormErrors({ subject: 'DSA', links: [link('', '')], files: [pdf] }), {});
  assert.match(fileProblem([{ name: 'a.exe', size: 1 }]), /not a PDF/);
  assert.match(fileProblem([{ name: 'a.pdf', size: 0 }]), /empty/);
  assert.match(fileProblem([{ name: 'a.pdf', size: MAX_FILE_BYTES + 1 }]), /larger/);
  assert.match(fileProblem(Array(11).fill(pdf)), /up to 10/);
});

test('unknown codes, and names every object has, give no message', () => {
  assert.match(shareMessage('ALREADY_REPORTED'), /already reported/);
  assert.equal(shareMessage('constructor'), null);
  assert.equal(shareMessage(undefined), null);
});
