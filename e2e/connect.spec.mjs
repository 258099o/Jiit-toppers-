import { chromium, expect, test } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeAddon } from '../scripts/build-connect.mjs';

/**
 * My JIIT without the bookmark: the real Connect add-on in a real browser,
 * with a stand-in for JIIT's portal at its own address. Chrome and Edge no
 * longer load add-ons from the command line, so this uses Playwright's
 * Chromium, or the one named in E2E_ADDON_BROWSER.
 */
const PORTAL = 'https://webportal.jiit.ac.in:6011';
const part = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const token = (id, hours = 2) => [part({ alg: 'HS256' }), part({ id, exp: Math.floor(Date.now() / 1000) + hours * 3600 }), 'c2lnbmF0dXJlLXZhbHVl'].join('.');

const PORTAL_PAGE = `<!doctype html><title>Pretend JIIT portal</title><button id="in">Sign in with Google</button><script>
  document.getElementById('in').onclick = () => {
    const student = window.student;
    sessionStorage.setItem('Token', student.token);
    // The real portal fills these in a moment later.
    setTimeout(() => { for (const [key, value] of Object.entries(student.rest)) sessionStorage.setItem(key, value); }, 400);
  };
</script>`;

const student = (n, name) => ({
  token: token(n),
  rest: { clientid: 'JAYPEE', userid: `JIIT21001${n}`, membertype: 'S', name, enrollmentno: `99250121${n}`, instituteid: '11IN1902J000001', institutename: 'JIIT Noida', Username: `99250121${n}`, tokendate: 'Mon Dec 28 2026' },
});

const SUBJECTS = [{ subjectId: 'S1', components: [], code: '15B11CI111', name: 'Data Structures', held: 40, attended: 34, percentage: 85 }];
const answers = {
  'attendance-meta': { styNumber: '3', semesters: [{ id: 'SEM1', code: '2026ODDSEM' }] },
  attendance: SUBJECTS,
};

let context;
let folder;
let base;
let calls;

test.beforeEach(async ({ baseURL }, info) => {
  test.skip(info.project.name === 'phone', 'Phone browsers take no add-ons.');
  base = baseURL;
  calls = [];
  folder = mkdtempSync(join(tmpdir(), 'jt-connect-'));
  writeAddon(join(folder, 'addon'), base);
  const executablePath = process.env.E2E_ADDON_BROWSER || undefined;
  context = await chromium.launchPersistentContext(join(folder, 'profile'), {
    executablePath, channel: executablePath ? undefined : 'chromium', serviceWorkers: 'block', viewport: { width: 1280, height: 800 },
    args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1', `--disable-extensions-except=${join(folder, 'addon')}`, `--load-extension=${join(folder, 'addon')}`],
  });
  // The weekly invitation to sign in would cover the page part-way through.
  await context.addInitScript(() => localStorage.setItem('jt-signin-nudge', String(Date.now())));
  await context.route(url => url.protocol.startsWith('http') && !['localhost', '127.0.0.1'].includes(url.hostname), route =>
    route.request().url().startsWith(PORTAL) ? route.fulfill({ contentType: 'text/html', body: PORTAL_PAGE }) : route.abort());
  await context.route('**/api/portal/data', async route => {
    const { op, ctx } = route.request().postDataJSON();
    calls.push({ op, member: ctx.memberId });
    await route.fulfill({ json: { data: answers[op] ?? [] } });
  });
});

test.afterEach(async () => {
  await context?.close();
  if (folder) rmSync(folder, { recursive: true, force: true });
});

const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('jiit-toppers:portal-session:v1') ?? sessionStorage.getItem('jiit-toppers:portal-session:v1') ?? 'null'));

async function signInAtPortal(portal, who) {
  await portal.evaluate(value => { window.student = value; }, who);
  await portal.getByRole('button', { name: 'Sign in with Google' }).click();
}

async function connect(page, who) {
  await page.goto(`${base}/portal`);
  const opening = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Connect with JIIT' }).click();
  const portal = await opening;
  await expect(page.getByText('Waiting for you to sign in on the JIIT portal.')).toBeVisible();
  // The add-on opens the tab before the stand-in can answer in it, and no real host can be reached.
  await portal.waitForLoadState().catch(() => {});
  await portal.goto(`${PORTAL}/studentportal/`);
  await signInAtPortal(portal, who);
  return portal;
}

test('Connect, sign in at JIIT, and My JIIT fills itself in', async () => {
  const page = await context.newPage();
  await page.goto(`${base}/portal`);
  await expect(page.getByRole('button', { name: 'Connect with JIIT' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Send to JIIT Toppers' })).toHaveCount(0);

  await connect(page, student('01', 'AARAV SHARMA'));
  await expect(page.getByText('Connected as Aarav')).toBeVisible();
  await expect(page.getByText('Data Structures').first()).toBeVisible();
  expect(page.url()).toBe(`${base}/portal`);
  expect(await page.evaluate(() => document.visibilityState)).toBe('visible');
  expect(new Set(calls.map(call => call.member))).toEqual(new Set(['JIIT2100101']));
});

test('a portal sign-in nobody asked for is left alone', async () => {
  const page = await context.newPage();
  await page.goto(`${base}/portal`);
  await expect(page.getByRole('button', { name: 'Connect with JIIT' })).toBeVisible();
  const portal = await context.newPage();
  await portal.goto(`${PORTAL}/studentportal/`);
  await signInAtPortal(portal, student('01', 'AARAV SHARMA'));
  await portal.waitForTimeout(4_000);
  expect(await saved(page)).toBeNull();
  expect(calls).toEqual([]);

  // Pressing Connect then uses the sign-in that is already there.
  await page.getByRole('button', { name: 'Connect with JIIT' }).click();
  await expect(page.getByText('Connected as Aarav')).toBeVisible();
});

test('the next JIIT sign-in reconnects by itself, and another student’s does not', async () => {
  const page = await context.newPage();
  const portal = await connect(page, student('01', 'AARAV SHARMA'));
  await expect(page.getByText('Connected as Aarav')).toBeVisible();

  // JIIT ends the session; the student signs in there again, with My JIIT open on another page.
  await page.goto(`${base}/mess`);
  const later = { ...student('01', 'AARAV SHARMA'), token: token('01', 3) };
  await signInAtPortal(portal, later);
  await expect.poll(async () => (await saved(page))?.token).toBe(later.token);

  await portal.evaluate(() => sessionStorage.clear());
  await signInAtPortal(portal, student('02', 'DIYA VERMA'));
  await expect(page.getByText('A different JIIT account signed in')).toBeVisible();
  expect((await saved(page)).memberId).toBe('JIIT2100101');
});

test('Disconnect stops it for good', async () => {
  const page = await context.newPage();
  const portal = await connect(page, student('01', 'AARAV SHARMA'));
  await expect(page.getByText('Connected as Aarav')).toBeVisible();
  await page.getByRole('button', { name: 'Disconnect' }).click();
  await expect(page.getByRole('button', { name: 'Connect with JIIT' })).toBeVisible();
  await signInAtPortal(portal, { ...student('01', 'AARAV SHARMA'), token: token('01', 3) });
  await portal.waitForTimeout(4_000);
  expect(await saved(page)).toBeNull();
});

test('signing out of JIIT Toppers forgets the JIIT session on a shared computer', async () => {
  const page = await context.newPage();
  await connect(page, student('01', 'AARAV SHARMA'));
  await expect(page.getByText('Connected as Aarav')).toBeVisible();
  // What the page finds after a signed-in student has just signed out.
  await page.evaluate(() => localStorage.setItem('jt-sync-meta', JSON.stringify({ userId: 'student-1', known: {}, dirty: {}, lastSync: 0 })));
  await page.goto(`${base}/portal`);
  await expect(page.getByRole('button', { name: 'Connect with JIIT' })).toBeVisible();
  expect(await saved(page)).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('jiit-toppers:portal-attendance:v1'))).toBeNull();
});
