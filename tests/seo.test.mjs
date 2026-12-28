import assert from 'node:assert/strict';
import test from 'node:test';
import { OG_IMAGE, PUBLIC_PAGES, buildLlmsFullTxt, buildLlmsTxt } from '../lib/site/seo-manifest.mjs';

test('PUBLIC_PAGES covers key public routes without private dashboards', () => {
  const paths = new Set(PUBLIC_PAGES.map(page => page.path));
  for (const required of ['/', '/hackathons', '/placements', '/campus', '/academics', '/timetable', '/mess', '/status']) {
    assert.ok(paths.has(required), `Expected ${required} in PUBLIC_PAGES`);
  }
  for (const privatePath of ['/dashboard', '/account', '/settings', '/admin', '/sign-in']) {
    assert.equal(paths.has(privatePath), false, `Did not expect private route ${privatePath} in sitemap`);
  }
});

test('OG_IMAGE uses standard 1200x630 banner dimensions', () => {
  assert.equal(OG_IMAGE.url, '/opengraph-image');
  assert.equal(OG_IMAGE.width, 1200);
  assert.equal(OG_IMAGE.height, 630);
});

test('buildLlmsTxt and buildLlmsFullTxt follow llmstxt.org markdown structure', () => {
  const llms = buildLlmsTxt('https://jiit-toppers.vercel.app');
  assert.match(llms, /^# JIIT Toppers/m);
  assert.match(llms, /## Daily Student Tools/);
  assert.match(llms, /https:\/\/jiit-toppers\.vercel\.app\/hackathons/);
  assert.match(llms, /https:\/\/jiit-toppers\.vercel\.app\/placements/);
  assert.match(llms, /https:\/\/jiit-toppers\.vercel\.app\/sitemap\.xml/);

  const full = buildLlmsFullTxt('https://jiit-toppers.vercel.app');
  assert.match(full, /## Platform Capabilities & Technical Notes/);
  assert.match(full, /Sector 62 and JIIT Sector 128/);
});
