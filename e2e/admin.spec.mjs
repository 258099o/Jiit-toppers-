import { expect } from '@playwright/test';
import { db, signIn, test, watchForErrors } from './helpers.mjs';

const ADMIN = 'e2e-admin@mail.jiit.ac.in';

test.beforeAll(async () => {
  await db.driveAccount.deleteMany({ where: { email: 'e2e-library@example.com' } });
  // A published Resource points at its submission (NO ACTION), so it must go before the student it belongs to.
  const ids = (await db.user.findMany({ where: { email: { startsWith: 'e2e-' } }, select: { id: true } })).map(u => u.id);
  if (ids.length) {
    await db.resource.deleteMany({ where: { OR: [{ uploaderId: { in: ids } }, { submission: { uploaderId: { in: ids } } }] } });
  }
  await db.user.deleteMany({ where: { email: { startsWith: 'e2e-' } } });
});
test.afterAll(() => db.$disconnect());

test('an admin connects Drive, adds a folder and files what was not recognised', async ({ page }) => {
  const problems = watchForErrors(page);
  await signIn(page, ADMIN, '/admin/drive');
  await expect(page.getByText('This page is for moderators.')).toBeVisible();

  await db.user.update({ where: { email: ADMIN }, data: { role: 'ADMIN' } });
  await page.reload();

  // Google's own consent screen is the one step skipped: read where we are sent, then come back as Google would.
  await expect(page.getByRole('link', { name: 'Connect a Google account' })).toHaveAttribute('href', '/api/admin/drive/connect');
  const start = await page.request.get('/api/admin/drive/connect', { maxRedirects: 0 });
  const consent = new URL(start.headers().location);
  expect(consent.origin).toBe('https://accounts.google.com');
  expect(consent.searchParams.get('scope')).toBe('https://www.googleapis.com/auth/drive.readonly');
  await page.goto(`${consent.searchParams.get('redirect_uri')}?code=e2e&state=${encodeURIComponent(consent.searchParams.get('state'))}`);
  await expect(page.getByText('Google Drive is connected.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'e2e-library@example.com' })).toBeVisible();

  await page.getByRole('button', { name: 'Add a folder' }).click();
  const picker = page.getByRole('dialog');
  await picker.getByRole('button', { name: 'E2E Study Material' }).click();
  await picker.getByRole('button', { name: 'Add E2E Study Material' }).click();
  await expect(page.getByText('4 listed, 1 waiting for a check.')).toBeVisible({ timeout: 30_000 });

  await expect(page.getByRole('link', { name: 'E2E scan 0042' })).toBeVisible();
  await page.getByRole('button', { name: 'Edit E2E scan 0042' }).click();
  const editor = page.getByRole('dialog');
  await editor.getByLabel('Subject', { exact: true }).fill('Data Structures');
  await editor.getByLabel('Semester').selectOption('3');
  await editor.getByLabel('Type').selectOption('ASSIGNMENT');
  await editor.getByRole('button', { name: 'Save and list' }).click();
  await expect(page.getByText('Nothing is waiting for a check')).toBeVisible();

  // A second sync must not undo the correction.
  await page.getByRole('button', { name: 'Sync now' }).click();
  await expect(page.getByText('5 listed, 0 waiting for a check.')).toBeVisible();
  const file = await db.driveFile.findUniqueOrThrow({ where: { driveId: 'filUnknown001' } });
  expect(file).toMatchObject({ kind: 'ASSIGNMENT', semester: 3, status: 'PUBLISHED', edited: true });

  // Files outside the chosen folder are never read.
  expect(await db.driveFile.count({ where: { driveId: 'filDiary00001' } })).toBe(0);
  const account = await db.driveAccount.findUniqueOrThrow({ where: { email: 'e2e-library@example.com' } });
  expect(account.token).not.toContain('e2e-refresh');
  expect(problems).toEqual([]);
});

test('a deleted Drive file leaves the library and a refused connection says so', async ({ page, request }) => {
  await signIn(page, ADMIN, '/admin/drive');
  await request.get(`${process.env.E2E_CONTROL_URL}/remove/filEndSem2025`);
  await page.getByRole('button', { name: 'Sync now' }).click();
  await expect(page.getByText('4 listed, 0 waiting for a check.')).toBeVisible();
  await page.getByRole('button', { name: 'Removed from Drive' }).click();
  await expect(page.getByText('E2E DS End Sem 2025')).toBeVisible();

  await request.get(`${process.env.E2E_CONTROL_URL}/restore`);
  await page.getByRole('button', { name: 'Sync now' }).click();
  await expect(page.getByText('5 listed, 0 waiting for a check.')).toBeVisible();

  // An answer that did not start here is refused.
  await page.goto('/api/classroom/callback?code=x&state=drive.forged');
  await expect(page.getByText('Google Drive could not be connected.')).toBeVisible();
});
