import { expect } from '@playwright/test';
import { db, signIn, expectNoSideScroll, test } from './helpers.mjs';

test.afterAll(() => db.$disconnect());

test('campus feed supports signed voting, nested replies and trending without leaking hidden threads', async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  const token = crypto.randomUUID().slice(0, 12);
  const email = `social-${info.project.name}-${token}@mail.jiit.ac.in`;
  await signIn(page, email, '/community/new');
  await page.locator('label').filter({ has: page.getByRole('radio', { name: 'Campus life', exact: true }) }).click();
  const title = `Campus discussion ${token}`;
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Details').fill('What club activities should we organise next semester?');
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  const post = await db.discussion.findFirstOrThrow({ where: { title } });
  expect(post.category).toBe('CAMPUS');
  const origin = new URL(page.url()).origin;
  const votePath = `/api/community/discussions/${post.id}/vote`;
  expect((await page.request.put(votePath, { headers: { origin }, data: { value: 1 } })).status()).toBe(403);
  const other = await browser.newContext({ viewport: page.viewportSize(), isMobile: info.project.name === "phone", hasTouch: info.project.name === "phone" });
  const voter = await other.newPage();
  const voterEmail = `voter-${token}@mail.jiit.ac.in`;
  try {
    await signIn(voter, voterEmail, `/community/${post.id}`);
    const up = voter.getByRole('button', { name: 'Upvote post' });
    const down = voter.getByRole('button', { name: 'Downvote post' });
    await up.click();
    await expect(up).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => db.discussionVote.count({ where: { discussionId: post.id, value: 1 } })).toBe(1);
    await down.click();
    await expect(down).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => db.discussionVote.count({ where: { discussionId: post.id, value: -1 } })).toBe(1);
    await voter.reload();
    await expect(down).toHaveAttribute('aria-pressed', 'true');
    await down.click();
    await expect.poll(() => db.discussionVote.count({ where: { discussionId: post.id } })).toBe(0);
    expect((await voter.request.put(votePath, { headers: { origin: 'https://other.example' }, data: { value: 1 } })).status()).toBe(403);
    expect((await voter.request.put(votePath, { headers: { origin }, data: { value: 99 } })).status()).toBe(400);
    // A duplicate request does not count twice.
    for (let i = 0; i < 2; i++) expect((await voter.request.put(votePath, { headers: { origin }, data: { value: 1 } })).status()).toBe(200);
    expect(await db.discussionVote.count({ where: { discussionId: post.id } })).toBe(1);
    await voter.getByLabel('Your reply').fill('We should organise a board game evening.');
    const firstSave = voter.waitForResponse(response => response.url().endsWith(`/api/community/discussions/${post.id}/replies`) && response.request().method() === 'POST');
    await voter.getByRole('button', { name: 'Post reply' }).click();
    expect((await firstSave).status()).toBe(201);
    await expect(voter.locator('.reply .thread-body').filter({ hasText: 'We should organise a board game evening.' })).toBeVisible();
    const parent = await db.discussionReply.findFirstOrThrow({ where: { discussionId: post.id } });
    await page.reload();
    await page.locator(`#reply-${parent.id}`).getByRole('button', { name: 'Reply', exact: true }).click();
    await expect(page.getByText(/Replying to/)).toBeVisible();
    await page.getByLabel('Your reply').fill('Great idea, let us ask the club.');
    const nestedSave = page.waitForResponse(response => response.url().endsWith(`/api/community/discussions/${post.id}/replies`) && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Post reply' }).click();
    expect((await nestedSave).status()).toBe(201);
    await expect(page.locator('.reply .thread-body').filter({ hasText: 'Great idea, let us ask the club.' })).toBeVisible();
    expect(await db.discussionReply.count({ where: { discussionId: post.id, parentId: parent.id } })).toBe(1);
    await expectNoSideScroll(page);
    const lessPopular = await db.discussion.create({ data: { title: `Another campus post ${token}`, body: 'Another topic for discussion', category: 'CAMPUS' } });
    const otherParent = await db.discussionReply.create({ data: { discussionId: lessPopular.id, body: 'Other thread reply' } });
    const hidden = await db.discussion.create({ data: { title: `Hidden campus post ${token}`, body: 'Not publicly visible', category: 'CAMPUS', isHidden: true } });
    try {
      expect((await voter.request.post(`/api/community/discussions/${post.id}/replies`, { headers: { origin }, data: { body: 'Wrong thread', parentId: otherParent.id } })).status()).toBe(404);
      expect((await voter.request.put(`/api/community/discussions/${hidden.id}/vote`, { headers: { origin }, data: { value: 1 } })).status()).toBe(404);
      await voter.goto(`/community?sort=trending&category=campus&q=${token}`);
      const links = voter.getByRole('region', { name: 'Discussions' }).getByRole('heading', { level: 2 });
      await expect(links.first()).toHaveText(title);
      await expect(voter.getByText(hidden.title)).toHaveCount(0);
      await expectNoSideScroll(voter);
    } finally { await db.discussion.deleteMany({ where: { id: { in: [lessPopular.id, hidden.id] } } }); }
  } finally {
    await other.close();
    await db.discussion.delete({ where: { id: post.id } });
  }
});
