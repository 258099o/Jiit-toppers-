import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalRedirect } from '../lib/site/canonical-host.mjs';

const site = 'https://jiit-toppers.vercel.app';

test('a one-off deploy address in production goes to the main address, keeping the page', () => {
  assert.equal(
    canonicalRedirect({ host: 'jiit-toppers-9ssksjtv7-jyc-website.vercel.app', env: 'production', siteUrl: site, path: '/sign-in', search: '?next=%2Fportal' }),
    'https://jiit-toppers.vercel.app/sign-in?next=%2Fportal',
  );
});

test('the main address, previews, local runs and custom domains are left alone', () => {
  assert.equal(canonicalRedirect({ host: 'jiit-toppers.vercel.app', env: 'production', siteUrl: site, path: '/', search: '' }), null);
  assert.equal(canonicalRedirect({ host: 'jiit-toppers-abc-jyc-website.vercel.app', env: 'preview', siteUrl: site, path: '/', search: '' }), null);
  assert.equal(canonicalRedirect({ host: 'localhost:3100', env: undefined, siteUrl: site, path: '/', search: '' }), null);
  assert.equal(canonicalRedirect({ host: 'jiittoppers.in', env: 'production', siteUrl: site, path: '/', search: '' }), null);
});
