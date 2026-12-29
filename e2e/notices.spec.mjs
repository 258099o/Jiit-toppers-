import { expect } from '@playwright/test';
import { db, expectNoSideScroll, signIn, test, watchForErrors } from './helpers.mjs';

const ADMIN = 'e2e-admin@mail.jiit.ac.in';
test.afterAll(() => db.$disconnect());

test('a notice about one subject reaches the students who take it', async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  const problems = watchForErrors(page);
  const title = `E2E class moved to LT-3 ${info.project.name}`;
  const [taking, notTaking] = ['three', 'five'].map(name => `e2e-notice-${name}-${info.project.name}@mail.jiit.ac.in`);
  await db.announcement.deleteMany({ where: { title } });
  await db.user.deleteMany({ where: { email: { in: [taking, notTaking] } } });

  await signIn(page, taking);
  const branch = await db.branch.upsert({ where: { code: 'CSE' }, create: { code: 'CSE', name: 'Computer Science and Engineering' }, update: {} });
  const student = await db.user.update({ where: { email: taking }, data: { branchId: branch.id, currentSemester: 3 } });
  const other = await db.user.create({ data: { email: notTaking, authProviderId: `e2e-${notTaking}`, branchId: branch.id, currentSemester: 5 } });

  // Published through the form an admin uses.
  const admin = await browser.newPage();
  await signIn(admin, ADMIN, '/admin?tab=announcements');
  const panel = admin.getByRole('tabpanel', { name: /Announcements/ });
  await panel.getByRole('button', { name: /announcement/i }).first().click();
  await admin.getByLabel('Title').fill(title);
  await admin.getByLabel('Content').fill('Data Structures meets in LT-3 this week instead of G4.');
  await admin.getByLabel('Subject').fill('data structures');
  await admin.getByRole('button', { name: /^(Publish|Save|Add|Create)/ }).last().click();
  await expect(panel.getByText(title)).toBeVisible();

  await expect.poll(() => db.notification.count({ where: { userId: student.id, type: 'ANNOUNCEMENT', body: title } })).toBe(1);
  expect(await db.notification.count({ where: { userId: other.id, type: 'ANNOUNCEMENT', body: title } })).toBe(0);

  await page.goto('/dashboard');
  await expect(page.getByRole('region', { name: 'Announcements' }).getByRole('link', { name: title })).toBeVisible();
  await page.goto('/vault/subject/data-structures');
  await expect(page.getByRole('region', { name: 'Announcements' }).getByText('instead of G4')).toBeVisible();
  const trail = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(trail.getByText('Data Structures')).toHaveAttribute('aria-current', 'page');
  await expectNoSideScroll(page);
  await trail.getByRole('link', { name: 'Study Vault' }).click();
  await page.waitForURL(/\/vault$/);
  await page.goto('/vault/subject/economics');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Announcements' })).toHaveCount(0);

  // The admin sees it in the log, beside how the site is doing. A student cannot open that page.
  await admin.goto('/admin?tab=health');
  const health = admin.getByRole('tabpanel', { name: 'Site health' });
  await expect(health.getByText(/published an announcement/).first()).toBeVisible();
  await expect(health.getByRole('region', { name: 'Speed' }).getByText(/answers timed/)).toBeVisible();
  await expectNoSideScroll(admin);
  await page.goto('/admin?tab=health');
  await expect(page.getByText('Moderators only.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Speed' })).toHaveCount(0);

  await admin.close();
  await db.announcement.deleteMany({ where: { title } });
  await db.user.deleteMany({ where: { email: { in: [taking, notTaking] } } });
  expect(problems).toEqual([]);
});
