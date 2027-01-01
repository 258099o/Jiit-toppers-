import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { rendersPerRequest } from '../lib/http/csp.mjs';
import { db, signInAsAdmin, test } from './helpers.mjs';

test.afterAll(() => db.$disconnect());

/** Everything the policy stops, in the page itself and in its workers and frames. */
async function watchPolicy(page) {
  const blocked = [];
  await page.exposeFunction('reportBlocked', text => { blocked.push(text); });
  await page.addInitScript(() => addEventListener('securitypolicyviolation', event => window.reportBlocked(`${event.effectiveDirective} stopped ${event.blockedURI} on ${location.pathname}`)));
  page.on('console', message => { if (/Content Security Policy/i.test(message.text())) blocked.push(message.text()); });
  return blocked;
}

test('pages with a nonce are not built ahead of time', () => {
  const { routes } = JSON.parse(readFileSync('.next/prerender-manifest.json', 'utf8'));
  // One made ahead of time would keep the scripts of the build and lose them all under a new nonce.
  expect(Object.keys(routes).filter(rendersPerRequest)).toEqual([]);
  expect(Object.keys(routes)).toContain('/privacy');
});

test('every page runs under the enforced policy', async ({ page }) => {
  test.setTimeout(240_000);
  const blocked = await watchPolicy(page);
  await signInAsAdmin(page, '/dashboard');
  const paths = [
    '/', '/academics', '/account', '/admin', '/admin/drive', '/calendar', '/campus', '/careers', '/classroom', '/community', '/community/new',
    '/dashboard', '/events', '/exams', '/hackathons', '/mess', '/notifications', '/papers', '/placements', '/portal', '/rooms', '/settings', '/status', '/timetable',
    '/vault', '/vault/subject/data-structures', '/events/no-such-fest', '/changelog', '/contact', '/offline', '/privacy', '/no-such-page',
  ];
  const nonces = new Set();
  for (const path of paths) {
    const response = await page.goto(path);
    const policy = response.headers()['content-security-policy'] ?? '';
    const scripts = policy.match(/script-src ([^;]*)/)?.[1] ?? '';
    expect(response.headers()['content-security-policy-report-only'], path).toBeUndefined();
    expect(response.headers()['x-powered-by'], path).toBeUndefined();
    // The streamed placements redirect can otherwise cancel the next page.goto.
    if (path === '/placements') {
      await page.waitForURL(url => url.pathname === '/campus' && url.searchParams.get('tab') === 'placements');
    }
    const landed = new URL(page.url()).pathname;
    if (rendersPerRequest(landed)) {
      expect(scripts, landed).not.toContain('unsafe-inline');
      nonces.add(scripts.match(/'nonce-([a-f0-9]{32})'/)?.[1]);
    } else expect(scripts, landed).toContain("'unsafe-inline'");
    // The page came to life: React attached itself to it.
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('body *')].some(node => Object.keys(node).some(key => key.startsWith('__reactFiber')))), { message: `${path} runs its scripts` }).toBe(true);
    // Wait for this lazy panel to load, not just the parent shell to hydrate.
    // Its browser bundle must run with the same strict policy.
    if (path === '/hackathons') {
      await expect(page.getByRole('searchbox', { name: 'Search hackathons' })).toBeVisible();
      await expect(page.getByRole('status', { name: 'Loading verified hackathons' })).toBeHidden();
    }
  }
  expect(nonces.has(undefined)).toBe(false);
  expect(nonces.size).toBeGreaterThan(20);
  expect(blocked).toEqual([]);
});

test('an injected script does not run, and the files the site shows do', async ({ page }) => {
  await signInAsAdmin(page, '/dashboard');
  const blocked = await watchPolicy(page);
  await page.goto('/vault');
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'window.injected = true';
    document.body.append(script);
    document.body.insertAdjacentHTML('beforeend', '<img src="/nothing-here.png" onerror="window.injected = true">');
  });
  await expect.poll(() => blocked.filter(line => line.startsWith('script-src')).length).toBeGreaterThanOrEqual(2);
  expect(await page.evaluate(() => window.injected)).toBeUndefined();

  // The marks sheet: a PDF made in the page, in an <object>.
  const before = blocked.length;
  await page.evaluate(() => {
    const shown = document.createElement('object');
    shown.type = 'application/pdf';
    shown.data = URL.createObjectURL(new Blob(['%PDF-1.4\n%%EOF'], { type: 'application/pdf' }));
    document.body.append(shown);
  });
  // A library file, in the reader's frame.
  const file = await db.driveFile.findUniqueOrThrow({ where: { driveId: 'filTreesNotes1' } });
  const { headers } = await page.request.get(`/api/vault/files/${file.id}`).then(response => ({ headers: response.headers() }));
  expect(headers['content-security-policy']).toMatch(/default-src 'none'.*frame-ancestors 'self'/);
  expect(headers['x-frame-options']).toBe('SAMEORIGIN');
  const loaded = page.waitForResponse(response => response.url().includes(`/api/vault/files/${file.id}`));
  await page.evaluate(id => {
    const frame = document.createElement('iframe');
    frame.src = `/api/vault/files/${id}`;
    document.body.append(frame);
  }, file.id);
  expect((await loaded).status()).toBeLessThan(300);
  // Previews from Google Drive may be framed. The test network stops them only after the policy has let them through.
  const asked = page.waitForEvent('requestfailed', request => request.url().startsWith('https://drive.google.com/file/d/'));
  await page.evaluate(() => { const frame = document.createElement('iframe'); frame.src = 'https://drive.google.com/file/d/none/preview'; document.body.append(frame); });
  expect((await asked).failure().errorText).not.toMatch(/BLOCKED_BY_CSP/);
  // On-device AI compiles WebAssembly.
  expect(await page.evaluate(() => WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])) && WebAssembly.instantiate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])).then(() => true))).toBe(true);
  expect(blocked.slice(before)).toEqual([]);
});

test('a browser report is accepted and answers nothing', async ({ request }) => {
  const report = { 'csp-report': { 'effective-directive': 'img-src', 'blocked-uri': 'https://x.example/a?secret=1', 'document-uri': 'http://localhost/vault?q=private' } };
  const answer = await request.post('/api/telemetry/csp', { headers: { 'content-type': 'application/csp-report' }, data: JSON.stringify(report) });
  expect(answer.status()).toBe(204);
});
