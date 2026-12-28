import { expect } from '@playwright/test';
import { db, expectNoSideScroll, test, watchForErrors } from './helpers.mjs';

test.afterAll(() => db.$disconnect());

test('a visitor finds a subject, keeps it, ticks a file and never sees private files', async ({ page, request }) => {
  const problems = watchForErrors(page);
  await db.vaultSubjectOpen.deleteMany();
  await page.goto('/vault');
  // Nothing is listed until a branch and a semester are chosen, in that order.
  const semester = page.getByRole('combobox', { name: 'Semester' });
  await expect(semester).toBeDisabled();
  await expect(page.locator('.subject-card')).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Branch' }).selectOption('CSE');
  await expect(page.locator('.subject-card')).toHaveCount(0);
  await semester.selectOption('4');
  const subjects = page.getByRole('region', { name: 'CSE, semester 4 subjects' });
  await expect(subjects.getByRole('link', { name: 'Software Engineering', exact: true })).toBeVisible();
  await expect(page.getByText(/JT4[A-Z]/)).toHaveCount(0);
  await expectNoSideScroll(page);

  // Initials work, and from any semester.
  await semester.selectOption('1');
  await page.getByLabel('Find a subject').fill('daa');
  const card = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Design and Analysis of Algorithms', exact: true }) });
  await card.getByRole('button', { name: /my shelf/ }).click();
  await page.getByLabel('Find a subject').fill('');
  const shelf = page.getByRole('navigation', { name: 'My shelf' });
  await shelf.getByRole('link', { name: 'Design and Analysis of Algorithms' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Design and Analysis of Algorithms' })).toBeVisible();
  // One type of file at a time.
  const type = page.getByRole('combobox', { name: 'Type of file' });
  await expect(page.getByRole('heading', { name: 'Previous-year papers' })).toHaveCount(0);
  await type.selectOption('PYQ');
  await expect(page.getByRole('heading', { name: 'Previous-year papers' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tutorials' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Helpful/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^Download/ }).first()).toHaveAttribute('href', /^https:\/\/drive\.google\.com\/uc\?export=download/);
  await page.getByRole('button', { name: /^Mark as done/ }).first().click();
  await expect(page.getByText(/^1 of \d+ files done$/)).toBeVisible();
  await expectNoSideScroll(page);

  // Opening a file counts once for the subject, however many are opened.
  const file = page.locator('.vault-file-title');
  for (const index of [0, 1]) {
    await file.nth(index).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  }
  await expect.poll(async () => (await db.vaultSubjectOpen.findMany()).map(row => [row.slug, row.opens])).toEqual([['design-and-analysis-of-algorithms', 1]]);

  await page.goto('/vault?sem=4');
  await expect(shelf.getByRole('link', { name: /Design and Analysis of Algorithms/ })).toBeVisible();
  await expect(page.getByText(/^1 of \d+ done$/)).toBeVisible();

  // Files from the private Drive library stay out of what a visitor is sent.
  expect(await (await request.get('/vault')).text()).not.toContain('E2E');
  expect(await (await request.get('/vault/subject/data-structures')).text()).not.toContain('E2E Trees and Graphs');
  expect((await request.post('/api/vault/opens', { headers: { origin: 'https://elsewhere.example' }, data: { slug: 'physics-1' } })).status()).toBe(403);
  expect(problems).toEqual([]);
});
