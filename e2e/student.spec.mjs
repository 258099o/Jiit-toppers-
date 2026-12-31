import { expect } from '@playwright/test';
import { db, expectNoSideScroll, signIn, signInAsAdmin, test, watchForErrors } from './helpers.mjs';

const student = info => `e2e-student-${info.project.name}@mail.jiit.ac.in`;

test.afterAll(() => db.$disconnect());

test('a student signs in, sets up a profile, studies from the vault and signs out', async ({ page }, info) => {
  test.setTimeout(150_000);
  const problems = watchForErrors(page);
  const email = student(info);
  await signIn(page, email, '/account');

  await page.getByLabel('Display name').fill('E2E Student');
  await page.getByLabel('Current semester').selectOption('3');
  await page.getByLabel('Branch').selectOption('CSE');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('Profile saved')).toBeVisible();
  await expect.poll(async () => (await db.user.findUniqueOrThrow({ where: { email }, include: { branch: true } })).branch?.code).toBe('CSE');

  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expectNoSideScroll(page);

  // Vault: search, open, save, vote.
  await page.goto('/vault?tab=library');
  const files = page.getByRole('list', { name: 'Files', exact: true });
  await expect(page.getByRole('heading', { name: 'Suggested for you' })).toBeVisible();
  await page.getByLabel('Search the library').fill('ds t2');
  await expect(files.getByRole('link', { name: 'E2E DS T2 2024', exact: true })).toBeVisible();
  await expect(files.getByRole('link', { name: 'E2E Linked Lists', exact: true })).toBeHidden();
  await page.getByLabel('Search the library').fill('trees');
  const notes = files.getByRole('link', { name: 'E2E Trees and Graphs', exact: true });
  await expect(notes).toBeVisible();
  const file = await page.request.get(await notes.getAttribute('href'));
  expect(file.headers()['content-type']).toBe('application/pdf');
  expect(file.headers()['x-frame-options']).toBe('SAMEORIGIN');
  expect((await file.body()).subarray(0, 5).toString()).toBe('%PDF-');
  const part = await page.request.get(await notes.getAttribute('href'), { headers: { range: 'bytes=0-3' } });
  expect(part.status()).toBe(206);
  expect((await part.body()).toString()).toBe('%PDF');

  await files.getByRole('button', { name: 'Save: E2E Trees and Graphs' }).click();
  await files.getByRole('button', { name: 'Helpful: E2E Trees and Graphs' }).click();
  await expect.poll(() => db.vaultVote.count({ where: { user: { email } } })).toBe(1);
  const popup = page.waitForEvent('popup', { timeout: 5_000 }).catch(() => null);
  await notes.click();
  const dialog = page.getByRole('dialog');
  if (await dialog.isVisible({ timeout: 3_000 }).catch(() => false)) await page.keyboard.press('Escape');
  await (await popup)?.close();

  await page.getByRole('button', { name: /^Saved/ }).click();
  await page.getByLabel('Search the library').fill('');
  await expect(files.getByRole('listitem')).toHaveCount(1);
  await page.getByRole('button', { name: 'Recently opened' }).click();
  await expect(files.getByRole('link', { name: 'E2E Trees and Graphs', exact: true })).toBeVisible();

  // Subject page and past papers.
  await files.getByRole('link', { name: /Data Structures/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Data Structures' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Type of file' }).selectOption('PYQ');
  await expect(page.getByRole('heading', { name: '2025' })).toBeVisible();
  await expectNoSideScroll(page);
  await page.goto('/vault?tab=pyqs');
  await page.getByLabel('Search the library').fill('E2E');
  await expect(files.getByRole('link', { name: 'E2E DS End Sem 2025', exact: true })).toBeVisible();
  await expect(files.getByRole('link', { name: 'E2E Trees and Graphs', exact: true })).toBeHidden();
  await expectNoSideScroll(page);

  // Saved items reach the account, so another device has them.
  await expect.poll(async () => (await db.userSyncItem.findFirst({ where: { user: { email }, key: 'jiit-toppers:vault-saved:v1' } }))?.value ?? '', { timeout: 30_000 }).toContain('d_');

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect.poll(async () => (await page.request.get('/api/vault')).status()).toBe(401);
  // The page clears this browser's copy once it has loaded signed out.
  await expect.poll(() => page.evaluate(() => localStorage.getItem('jiit-toppers:vault-saved:v1')).catch(() => 'page is loading')).toBeNull();
  expect(problems).toEqual([]);
});

test('files and admin tools stay closed to people who should not have them', async ({ page, request }, info) => {
  const file = await db.driveFile.findUniqueOrThrow({ where: { driveId: 'filTreesNotes1' } });
  expect((await request.get(`/api/vault/files/${file.id}`)).status()).toBe(401);
  await signIn(page, `e2e-other-${info.project.name}@mail.jiit.ac.in`, '/vault');
  await db.driveFile.update({ where: { id: file.id }, data: { status: 'HIDDEN' } });
  try {
    expect((await page.request.get(`/api/vault/files/${file.id}`)).status()).toBe(404);
  } finally {
    await db.driveFile.update({ where: { id: file.id }, data: { status: 'PUBLISHED' } });
  }
  for (const path of ['/api/admin/drive', '/api/admin/drive/files', '/api/admin/drive/connect']) expect((await page.request.get(path)).status(), path).toBe(403);
  const forged = await page.request.patch('/api/admin/drive/files', { headers: { origin: new URL(page.url()).origin }, data: { ids: [file.id], status: 'HIDDEN' } });
  expect(forged.status()).toBe(403);
  const crossSite = await page.request.put('/api/vault/votes', { headers: { origin: 'https://elsewhere.example' }, data: { id: `d_${file.id}`, helpful: true } });
  expect(crossSite.status()).toBe(403);
  // Nobody can read another student's synced data: the account comes from the session, not the request.
  const mine = await (await page.request.get('/api/me/sync')).json();
  expect(JSON.stringify(mine)).not.toContain('d_');
});

test('several requests on a first visit all succeed and make one account', async ({ page }, info) => {
  const email = `e2e-first-${info.project.name}@mail.jiit.ac.in`;
  await db.user.deleteMany({ where: { email } });
  await page.goto('/sign-in');
  const origin = new URL(page.url()).origin;
  const signedIn = await page.request.post('/api/auth/sign-in/email-otp', { headers: { origin }, data: { email, otp: '424242' } });
  expect(signedIn.ok()).toBe(true);
  const answers = await Promise.all(Array.from({ length: 8 }, () => page.request.get('/api/me')));
  expect(answers.map(answer => answer.status())).toEqual(Array(8).fill(200));
  expect(await db.user.count({ where: { email } })).toBe(1);
});

test('a shared link is checked by a moderator, then listed with credit', async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  const title = `E2E Unit 1 notes ${info.project.name}`;
  await db.resource.deleteMany({ where: { title } });
  await signIn(page, student(info), '/vault?tab=submit');
  // The contribution form must come before the potentially lengthy catalogue.
  const shareForm = page.getByRole('form', { name: 'Share a resource' });
  await expect(shareForm).toBeVisible();
  const libraryHeading = page.getByRole('heading', { name: 'Academic resources' });
  await expect(libraryHeading).toBeVisible();
  const formBox = await shareForm.boundingBox();
  const libraryBox = await libraryHeading.boundingBox();
  expect(formBox.y + formBox.height).toBeLessThanOrEqual(libraryBox.y);
  await expectNoSideScroll(page);
  // Typing before the page has taken over is lost, so type until it stays.
  const subject = page.getByLabel('Subject', { exact: true });
  await expect(async () => { await subject.fill('Operating Systems'); await page.waitForTimeout(150); await expect(subject).toHaveValue('Operating Systems', { timeout: 200 }); }).toPass();
  await page.getByLabel('Resource title').fill(title);
  await page.getByLabel('Google Drive link').fill(`https://drive.google.com/file/d/e2eShared${info.project.name}0001/view`);
  await page.getByRole('button', { name: 'Submit for approval' }).click();
  await expect.poll(() => db.resource.count({ where: { title, status: 'PENDING' } })).toBe(1);

  await page.goto('/vault?tab=library');
  await page.getByLabel('Search the library').fill(title);
  await expect(page.getByText('No files match')).toBeVisible();

  const moderator = await browser.newPage();
  await signInAsAdmin(moderator, '/vault?tab=browse');
  const row = moderator.locator('.jt-resource-file', { hasText: title });
  await row.getByRole('button', { name: 'Approve' }).click();
  await expect.poll(() => db.resource.count({ where: { title, status: 'APPROVED' } })).toBe(1);
  await moderator.close();

  await page.reload();
  await page.getByLabel('Search the library').fill(title);
  await expect(page.getByRole('list', { name: 'Files', exact: true }).getByRole('listitem').filter({ hasText: title }).getByText(/Shared by/)).toBeVisible();
});

test('community: ask, answer and accept', async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  await signIn(page, student(info), '/community/new');
  const title = `E2E how do I revise graphs? ${info.project.name} ${Date.now()}`;
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Details').fill('Which topics should I start with before the T2 exam?');
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  const url = page.url();
  const other = await browser.newPage();
  await signIn(other, `e2e-other-${info.project.name}@mail.jiit.ac.in`, new URL(url).pathname);
  await other.getByLabel('Your reply').fill('Start with BFS and DFS, then shortest paths.');
  await other.getByRole('button', { name: 'Post reply' }).click();
  await expect(other.getByText('Start with BFS and DFS')).toBeVisible();
  await expect(other.getByRole('button', { name: 'Hide' })).toHaveCount(0);
  await other.close();
  await page.reload();
  await expect(page.getByText('Start with BFS and DFS')).toBeVisible();
});

test('career tools save once, even when the browser sends twice', async ({ page }, info) => {
  const email = student(info);
  await signIn(page, email, '/careers');
  const origin = new URL(page.url()).origin;
  const run = `${Date.now()}`;
  const send = (path, data, key) => page.request.post(path, { headers: { origin, 'idempotency-key': key }, data });
  const resume = { title: `E2E resume ${run}`, url: 'https://drive.google.com/file/d/e2eResume0001/view' };
  const key = crypto.randomUUID();
  const [first, second] = [await send('/api/careers/resumes', resume, key), await send('/api/careers/resumes', resume, key)];
  expect([first.status(), second.status()]).toEqual([201, 201]);
  expect(second.headers()['x-idempotent-replay']).toBe('true');
  expect(await db.resumeVersion.count({ where: { title: resume.title } })).toBe(1);
  expect((await send('/api/careers/resumes', { ...resume, title: 'Something else' }, key)).status()).toBe(409);
  const story = { company: 'E2E Company', title: `E2E interview ${run}`, content: 'Two online rounds, then one technical interview about projects, data structures and SQL joins.' };
  expect((await send('/api/careers/experiences', story, crypto.randomUUID())).status()).toBe(201);
  expect(await db.placementExperience.findFirst({ where: { title: story.title }, select: { isApproved: true } })).toEqual({ isApproved: false });
});

test('attendance planner gives the right advice', async ({ page }, info) => {
  await signIn(page, student(info), '/academics?tab=records');
  await page.getByLabel('Classes held').fill('40');
  await page.getByLabel('Classes attended').fill('28');
  await page.getByLabel('Target (%)').fill('75');
  // 28/40 is 70%; 8 straight classes make 36/48, exactly 75%.
  await expect(page.getByText('Attend the next 8 consecutive classes to reach your target.')).toBeVisible();
});

const PAGES = ['/', '/dashboard', '/timetable', '/portal', '/academics', '/academics?tab=records', '/academics?tab=attendance', '/papers', '/exams', '/vault', '/vault?tab=submit', '/vault?tab=library', '/vault/subject/design-and-analysis-of-algorithms', '/vault?tab=browse', '/vault?tab=submit', '/calendar', '/mess', '/rooms', '/campus', '/campus?tab=clubs', '/campus?tab=events', '/campus?tab=hackathons', '/community', '/community/new', '/placements', '/careers', '/hackathons', '/classroom', '/notifications', '/settings', '/account', '/contact', '/privacy', '/changelog', '/status'];

test('every page opens without errors or sideways scrolling', async ({ page }, info) => {
  test.setTimeout(240_000);
  const problems = watchForErrors(page);
  page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource|ERR_FAILED|status of 5\d\d/.test(message.text())) problems.push(`${new URL(page.url()).pathname} console: ${message.text().slice(0, 200)}`); });
  await signIn(page, student(info), '/dashboard');
  for (const path of PAGES) {
    const response = await page.goto(path);
    expect(response.status(), path).toBeLessThan(400);
    await expect(page.getByRole('heading', { level: 1 }).first(), path).toBeVisible();
    await page.waitForTimeout(400);
    await expectNoSideScroll(page);
  }
  expect(problems).toEqual([]);
});
