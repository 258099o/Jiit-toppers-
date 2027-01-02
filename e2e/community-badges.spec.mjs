import { expect } from '@playwright/test';
import { db, expectNoSideScroll, test } from './helpers.mjs';

test.afterAll(() => db.$disconnect());

test('earned tiers appear beside post and nested reply authors, excluding unapproved resources', async ({ page }) => {
  const token = crypto.randomUUID().slice(0, 12);
  const title = `Contribution badges ${token}`;
  const authors = await Promise.all(['mentor', 'guide', 'pending', 'beginner'].map(name =>
    db.user.create({ data: { name: `${name}-${token}`, email: `${name}-${token}@mail.jiit.ac.in` } })));
  const [mentor, guide, pending, beginner] = authors;
  const ids = authors.map(author => author.id);
  let thread;
  try {
    await db.resource.createMany({ data: [
      ...Array.from({ length: 25 }, () => ({ uploaderId: mentor.id, status: 'APPROVED' })),
      ...Array.from({ length: 10 }, () => ({ uploaderId: guide.id, status: 'APPROVED' })),
      { uploaderId: beginner.id, status: 'APPROVED' },
      ...Array.from({ length: 5 }, () => ({ uploaderId: beginner.id, status: 'PENDING' })),
      { uploaderId: pending.id, status: 'PENDING' },
      { uploaderId: pending.id, status: 'REJECTED' },
    ].map(resource => ({ ...resource, title, type: 'NOTE' })) });
    thread = await db.discussion.create({ data: { title, body: 'Testing contributor tiers', category: 'CAMPUS', authorId: mentor.id } });
    const root = await db.discussionReply.create({ data: { discussionId: thread.id, authorId: guide.id, body: 'Study guide reply' } });
    const nested = await db.discussionReply.create({ data: { discussionId: thread.id, parentId: root.id, authorId: beginner.id, body: 'First contribution' } });
    const unapproved = await db.discussionReply.create({ data: { discussionId: thread.id, authorId: pending.id, body: 'No approved uploads' } });
    await page.goto(`/community?q=${token}`);
    const card = page.locator('article.thread-card').filter({ hasText: title });
    await expect(card.getByText('Vault mentor', { exact: true })).toBeVisible();
    await expectNoSideScroll(page);
    await page.getByRole('link', { name: title }).click();
    await expect(page.locator('article').getByText('Vault mentor', { exact: true })).toBeVisible();
    await expect(page.locator(`#reply-${root.id}`).getByText('Study guide', { exact: true })).toBeVisible();
    await expect(page.locator(`#reply-${nested.id}`).getByText('Vault contributor', { exact: true })).toBeVisible();
    await expect(page.locator(`#reply-${unapproved.id}`).locator('[aria-label$="approved study files"]')).toHaveCount(0);
    await expectNoSideScroll(page);
    // Removing approval must also remove the badge, with no stale client-side state.
    await db.resource.updateMany({ where: { uploaderId: guide.id }, data: { status: 'REJECTED' } });
    await page.reload();
    await expect(page.locator(`#reply-${root.id}`).locator('[aria-label$="approved study files"]')).toHaveCount(0);
  } finally {
    if (thread) await db.discussion.delete({ where: { id: thread.id } });
    await db.resource.deleteMany({ where: { uploaderId: { in: ids } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
  }
});
