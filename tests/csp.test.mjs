import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { contentSecurityPolicy, FILE_POLICY, rendersPerRequest, scriptHash, summariseReport } from '../lib/http/csp.mjs';

const directive = (policy, name) => policy.split('; ').find(part => part.startsWith(`${name} `));

test('a page with a nonce runs no other inline script', () => {
  const policy = contentSecurityPolicy({ nonce: 'abc', hashes: [scriptHash('hello')] });
  const scripts = directive(policy, 'script-src');
  assert.match(scripts, /'nonce-abc'/);
  assert.match(scripts, /'sha256-LPJNul\+wow4m6DsqxbninhsWHlwfp0JecwQzYpOLmCQ='/);
  assert.doesNotMatch(scripts, /unsafe-inline|'unsafe-eval'|https:( |$)|\*/);
  assert.match(directive(contentSecurityPolicy(), 'script-src'), /'unsafe-inline'/);
  assert.match(directive(contentSecurityPolicy({ dev: true }), 'script-src'), /'unsafe-eval'/);
});

test('both policies close what the site does not use', () => {
  for (const policy of [contentSecurityPolicy(), contentSecurityPolicy({ nonce: 'abc' })]) {
    assert.equal(directive(policy, 'frame-ancestors'), "frame-ancestors 'none'");
    assert.equal(directive(policy, 'base-uri'), "base-uri 'self'");
    assert.equal(directive(policy, 'object-src'), 'object-src blob:');
    assert.doesNotMatch(directive(policy, 'connect-src'), / https:( |$)| \*( |$)/);
  }
  assert.match(FILE_POLICY, /^default-src 'none'/);
  assert.doesNotMatch(FILE_POLICY, /script-src/);
});

/** Every page address in app/, with a made-up value for each [part]. */
function pages(directory = fileURLToPath(new URL('../app', import.meta.url)), path = '') {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    if (entry.name === 'page.tsx') return [path || '/'];
    if (!entry.isDirectory() || entry.name === 'api') return [];
    const part = /^\(.*\)$/.test(entry.name) ? '' : `/${entry.name.replace(/^\[.*\]$/, 'some-value')}`;
    return pages(`${directory}/${entry.name}`, path + part);
  });
}

test('only the pages built ahead of time go without a nonce', () => {
  assert.deepEqual(pages().filter(path => !rendersPerRequest(path)).sort(), ['/account/academics', '/changelog', '/contact', '/offline', '/privacy', '/today']);
  assert.equal(rendersPerRequest('/vault/'), true);
  assert.equal(rendersPerRequest('/community/u/x/y'), false);
});

test('a report keeps no private address and skips browser extensions', () => {
  const report = extra => summariseReport({ 'csp-report': { 'effective-directive': 'connect-src', 'document-uri': 'https://site.example/vault?q=secret#x', ...extra } });
  assert.deepEqual(report({ 'blocked-uri': 'https://x.example/a/b?token=1', 'line-number': 4 }), { directive: 'connect-src', blocked: 'https://x.example', source: undefined, page: '/vault', line: 4 });
  assert.equal(report({ 'blocked-uri': 'inline' }).blocked, 'inline');
  assert.equal(report({ 'blocked-uri': 'blob:https://site.example/1' }).blocked, 'https://site.example');
  assert.equal(report({ 'source-file': 'chrome-extension://abcdef/content.js' }), null);
  assert.equal(report({ 'source-file': 'chrome-extension' }), null);
  for (const body of [null, 'x', {}, { 'csp-report': 4 }, { 'csp-report': {} }]) assert.equal(summariseReport(body), null);
});
