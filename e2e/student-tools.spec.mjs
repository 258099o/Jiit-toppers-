import { expect } from '@playwright/test';
import { db, test, signIn, expectNoSideScroll } from './helpers.mjs';
import { randomUUID } from 'node:crypto';

test.afterAll(() => db.$disconnect());

test('compact home has direct academic shortcuts without the animated owl', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');
  await expect(page.locator('.stage-owl')).toBeHidden();
  await expect(page.locator('.home-launch a[href="/portal"]')).toBeVisible();
  await expect(page.locator('.home-launch a[href="/timetable"]')).toBeVisible();
  await expectNoSideScroll(page);
});

test('students can find unanswered threads, quote a reply and see approved contributions', async ({ page }) => {
  test.setTimeout(90_000);
  const token = randomUUID().slice(0, 12);
  const email = 'contributor-' + token + '@mail.jiit.ac.in';
  await signIn(page, email, '/community');
  const { id } = await db.user.findUniqueOrThrow({ where: { email }, select: { id: true } });
  const title = 'Campus help ' + token;
  const thread = await db.discussion.create({ data: { authorId: id, category: 'QUESTION', title, body: 'Where is the lab?' } });
  try {
    const filter = '/community?sort=unreplied&q=' + token;
    await page.goto(filter);
    await expect(page.getByRole('link', { name: title })).toBeVisible();
    await db.discussionReply.create({ data: { authorId: id, discussionId: thread.id, body: 'Check the ground floor.' } });
    await page.reload();
    await expect(page.getByText('No threads waiting for a first reply')).toBeVisible();
    await page.goto('/community/' + thread.id);
    const field = page.getByLabel('Your reply');
    await field.fill('Thank you!');
    await page.getByRole('button', { name: 'Quote reply' }).click();
    await expect(field).toHaveValue(/Check the ground floor\.\n\nThank you!$/);
    await db.resource.createMany({ data: ['APPROVED','PENDING','REJECTED'].map(status => ({
      title, type: 'NOTE', status, uploaderId: id,
    })) });
    await page.goto('/vault');
    await expect(page.getByText('Your contributions · 1 this month · 1 all time')).toBeVisible();
    await page.goto('/community/u/' + id);
    await expect(page.getByText('Contributor', { exact: true })).toBeVisible();
  } finally {
    await db.resource.deleteMany({ where: { uploaderId: id, title } });
    await db.discussion.delete({ where: { id: thread.id } });
  }
});
