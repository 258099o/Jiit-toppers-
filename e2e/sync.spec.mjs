import { expect } from '@playwright/test';
import { SYNC_ITEMS, SYNC_MAX_VALUE } from '../lib/sync/keys.mjs';
import { db, signIn, test, watchForErrors } from './helpers.mjs';

const PERSONAL = SYNC_ITEMS.filter(item => item.personal).map(item => item.key);
const TIMETABLE = 'jiit-toppers:timetable:v1';
const mail = (name, info) => `e2e-sync-${name}-${info.project.name}@mail.jiit.ac.in`;
const read = (page, keys) => page.evaluate(list => Object.fromEntries(list.map(key => [key, localStorage.getItem(key)])), keys);
const write = (page, values) => page.evaluate(entries => {
  for (const [key, value] of Object.entries(entries)) {
    if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
    window.dispatchEvent(new CustomEvent('jiit-local-storage-change', { detail: key }));
  }
}, values);
const stored = async (email, key) => (await db.userSyncItem.findFirst({ where: { key, user: { email } } }))?.value;

test.afterAll(() => db.$disconnect());

test('everything a student saves reaches their other device, and leaves a shared one at sign-out', async ({ page, browser }, info) => {
  test.slow();
  const email = mail('two-devices', info);
  const other = mail('next-person', info);
  await db.user.deleteMany({ where: { email: { in: [email, other] } } });
  const problems = watchForErrors(page);

  await signIn(page, email, '/settings');
  const values = Object.fromEntries(PERSONAL.map(key => [key, JSON.stringify({ saved: key, by: 'first device 😀' })]));
  await write(page, values);
  await expect.poll(() => db.userSyncItem.count({ where: { key: { in: PERSONAL }, user: { email } } }), { timeout: 30_000 }).toBe(PERSONAL.length);

  // The same student on a second device.
  const second = await browser.newContext(info.project.use);
  const phone = await second.newPage();
  await signIn(phone, email, '/settings');
  await expect.poll(() => read(phone, PERSONAL), { timeout: 30_000 }).toEqual(values);

  // An edit there comes back when the student returns to the first window, without a reload.
  await write(phone, { [TIMETABLE]: '["edited on the second device"]', 'jiit-toppers:study-tasks:v1': null });
  await expect.poll(() => stored(email, TIMETABLE)).toBe('["edited on the second device"]');
  await expect.poll(async () => {
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    return read(page, [TIMETABLE, 'jiit-toppers:study-tasks:v1']);
  }, { timeout: 40_000 }).toEqual({ [TIMETABLE]: '["edited on the second device"]', 'jiit-toppers:study-tasks:v1': null });

  // A change made without a connection is kept and sent later.
  await page.context().setOffline(true);
  await write(page, { [TIMETABLE]: '["edited offline"]' });
  await page.waitForTimeout(3_000);
  expect(await stored(email, TIMETABLE)).toBe('["edited on the second device"]');
  await page.context().setOffline(false);
  await expect.poll(() => stored(email, TIMETABLE), { timeout: 30_000 }).toBe('["edited offline"]');

  // Signing out clears this browser, not the account.
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect.poll(async () => (await page.request.get('/api/me')).status()).toBe(401);
  await page.goto('/sign-in');
  await expect.poll(async () => Object.values(await read(page, PERSONAL)).filter(value => value?.includes('first device') || value?.includes('offline'))).toEqual([]);
  await signIn(page, other, '/settings');
  await expect(page.getByText(/^Synced /)).toBeVisible();
  expect(Object.values(await read(page, PERSONAL)).filter(value => value?.includes('first device'))).toEqual([]);
  expect(await stored(email, TIMETABLE)).toBe('["edited offline"]');
  await second.close();
  expect(problems).toEqual([]);
});

test('an item too large for the account is named, and the rest still syncs', async ({ page }, info) => {
  const email = mail('large', info);
  await db.user.deleteMany({ where: { email } });
  await signIn(page, email, '/settings');
  await write(page, { 'jiit-toppers:flashcards:v1': JSON.stringify('x'.repeat(SYNC_MAX_VALUE + 1)), [TIMETABLE]: '["small"]' });
  await expect.poll(() => stored(email, TIMETABLE)).toBe('["small"]');
  await expect(page.getByText('Too large to sync: Flashcards.')).toBeVisible();
  expect(await stored(email, 'jiit-toppers:flashcards:v1')).toBeUndefined();
});
