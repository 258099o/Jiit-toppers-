import { expect } from '@playwright/test';
import { db, expectNoSideScroll, signIn, test, watchForErrors } from './helpers.mjs';

const mail = (name, info) => `e2e-${name}-${info.project.name}@mail.jiit.ac.in`;
const field = (page, name) => page.getByLabel(name, { exact: true });
test.afterAll(() => db.$disconnect());

/** A signed-in account from nothing, so a second run starts the same way. */
async function fresh(page, email, next) {
  await db.user.deleteMany({ where: { email } });
  await signIn(page, email, next);
}

test('a new student signs up, sets up a semester, edits the profile and signs out', async ({ page }, info) => {
  const problems = watchForErrors(page);
  const email = mail('new', info);
  await fresh(page, email, '/dashboard');

  const setup = page.getByRole('form', { name: 'Set up your semester' });
  await setup.getByRole('button', { name: 'Show my subjects' }).click();
  await expect(setup.getByRole('alert')).toHaveText('Choose your campus, branch and semester.');
  await setup.getByLabel(/^Your name/).fill('Asha Verma');
  await setup.getByText('Sector 128').click();
  await setup.getByText('CSE', { exact: true }).click();
  await setup.getByRole('group', { name: 'Semester' }).getByText('3', { exact: true }).click();
  await setup.getByRole('button', { name: 'Show my subjects' }).click();
  await expect(setup).toBeHidden();
  expect(await db.user.findUniqueOrThrow({ where: { email }, select: { name: true, currentSemester: true, campus: { select: { code: true } }, branch: { select: { code: true } } } }))
    .toEqual({ name: 'Asha Verma', currentSemester: 3, campus: { code: '128' }, branch: { code: 'CSE' } });
  await expect(page.getByText(/^Good \w+, Asha$/)).toBeVisible();
  await expect(page.getByText('CSE, Semester 3, Sector 128')).toBeVisible();
  await expectNoSideScroll(page);

  await page.goto('/account');
  const number = page.getByLabel(/^Enrolment number/);
  await number.fill('not a number');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('Use letters and numbers only')).toBeVisible();
  await number.fill('2310 3001');
  await page.getByLabel(/^Short bio/).fill('Likes graphs.');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('Profile saved')).toBeVisible();
  await page.reload();
  await expect(number).toHaveValue('23103001');
  await expect(page.getByLabel(/^Short bio/)).toHaveValue('Likes graphs.');
  await expectNoSideScroll(page);

  // The number is private: the page other students see does not have it.
  const { id } = await db.user.findUniqueOrThrow({ where: { email }, select: { id: true } });
  const profile = await (await page.request.get(`/community/u/${id}`)).text();
  expect(profile).toContain('Asha Verma');
  expect(profile).not.toContain('23103001');

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect.poll(async () => (await page.request.get('/api/me')).status()).toBe(401);
  await page.goto('/sign-in');
  await page.getByText('Can’t get into your account?').click();
  await expect(page.getByText('There is no password to reset.')).toBeVisible();
  expect(problems).toEqual([]);
});

test('typed-in attendance is named as the student’s own, with what to do next', async ({ page }, info) => {
  const problems = watchForErrors(page);
  const email = mail('attendance', info);
  await fresh(page, email, '/academics?tab=attendance');
  await expect(page.getByText('No attendance yet')).toBeVisible();

  await page.getByRole('link', { name: 'Type it in' }).click();
  await field(page, 'Term label').fill('Semester 3');
  await field(page, 'Academic year').fill('2026');
  await field(page, 'Semester number').fill('3');
  await page.getByRole('button', { name: 'Create term' }).click();
  await field(page, 'Course code').fill('CS301');
  await field(page, 'Course name').first().fill('Data Structures');
  await field(page, 'Credits').first().fill('4');
  await page.getByRole('button', { name: 'Add subject' }).click();
  const subject = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Data Structures' }) });
  await subject.getByLabel('Classes held').fill('20');
  await subject.getByLabel('Classes attended').fill('14');
  await subject.getByRole('button', { name: 'Save attendance' }).click();
  await expect(subject.getByRole('status')).toBeVisible();

  await page.goto('/academics?tab=attendance');
  const list = page.getByRole('list', { name: 'Attendance typed in by you' });
  await expect(list.getByText('Attend the next 4 classes in a row to reach 75%')).toBeVisible();
  await expect(page.getByText('14 of 20 classes, typed in by you')).toBeVisible();
  await expect(page.getByText(/not official ones/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'From the JIIT portal' })).toHaveCount(0);
  await expectNoSideScroll(page);
  await page.goto('/dashboard');
  await expect(page.getByText(/typed in by you/i).first()).toBeVisible();

  // Counts from the portal are shown apart, and only the guess is called an estimate.
  await page.evaluate(() => localStorage.setItem('jiit-toppers:jiit-record:v1', JSON.stringify({ attendance: { savedAt: new Date().toISOString(), semester: 'ODD', subjects: [{ subjectId: 'x', code: 'CS302', name: 'Databases', held: 30, attended: 27, percent: 90 }] } })));
  await page.goto('/academics?tab=attendance');
  await expect(page.getByRole('list', { name: 'Attendance from the JIIT portal' }).getByText('Databases')).toBeVisible();
  await expect(list.getByText('Data Structures')).toBeVisible();
  await expect(page.getByText('27 of 30 classes, from the JIIT portal')).toBeVisible();
  await expectNoSideScroll(page);
  expect(problems).toEqual([]);
});

test('a class can be cancelled or added for one date only', async ({ page }) => {
  const problems = watchForErrors(page);
  // A visitor: moving the clock would sign a student out as idle. Early in the day, so every class is still to come.
  await page.goto('/timetable');
  await page.clock.setFixedTime(new Date('2027-01-04T07:00:00+05:30'));
  await page.evaluate(() => localStorage.setItem('jiit-toppers:timetable:v1', JSON.stringify([
    { id: 'a', day: 1, start: '09:00', end: '09:50', subject: 'Data Structures', code: '', kind: 'lecture', room: 'G4', teacher: 'A. Rao' },
    { id: 'b', day: 1, start: '11:00', end: '11:50', subject: 'Databases', code: '', kind: 'lecture', room: 'LT1', teacher: '' },
  ])));
  await page.reload();
  const next = page.locator('.tt-next');
  await expect(next).toContainText('Data Structures');
  await expect(next).toContainText('A. Rao');

  await page.getByRole('button', { name: 'Add a change' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Save change' }).click();
  await expect(page.getByText('Data Structures is cancelled')).toBeVisible();
  await expect(next).toContainText('Databases');

  await page.getByRole('button', { name: 'Add a change' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('What changed').selectOption('extra');
  await form.getByRole('button', { name: 'Save change' }).click();
  await expect(form.getByRole('alert')).toBeVisible();
  await form.getByLabel('Subject').fill('Maths tutorial');
  await form.getByLabel('Starts').fill('08:00');
  await form.getByLabel('Ends').fill('08:50');
  await form.getByRole('button', { name: 'Save change' }).click();
  await expect(next).toContainText('Maths tutorial');
  await expectNoSideScroll(page);

  await page.getByRole('button', { name: /^Undo: Data Structures/ }).click();
  await expect(page.getByText('Data Structures is cancelled')).toHaveCount(0);
  // A week later the timetable is back to normal.
  await page.clock.setFixedTime(new Date('2027-01-11T07:00:00+05:30'));
  await page.reload();
  await expect(next).toContainText('Data Structures');
  await expect(page.getByText('Maths tutorial')).toHaveCount(0);
  // React notices that the server's date is not the made-up one here. The test that opens every page runs on the real date and allows no such error.
  expect(problems.filter(problem => !problem.includes('React error #418'))).toEqual([]);
});

test('past papers can be narrowed, opened and saved', async ({ page }, info) => {
  const problems = watchForErrors(page);
  await fresh(page, mail('papers', info), '/papers');
  await expect(page.getByRole('heading', { level: 1, name: 'Past papers' })).toBeVisible();
  const papers = page.getByRole('list', { name: 'Papers' });
  await page.getByLabel('Search past papers').fill('E2E DS');
  await expect(papers.getByRole('link', { name: 'E2E DS T2 2024', exact: true })).toBeVisible();
  await expect(papers.getByRole('link', { name: 'E2E Trees and Graphs', exact: true })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Year' }).selectOption('2024');
  await expect(page).toHaveURL(/year=2024/);
  await expect(papers.getByRole('link', { name: 'E2E DS End Sem 2025', exact: true })).toHaveCount(0);
  // The address holds the search, so a reload or a shared link shows the same papers.
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Year' })).toHaveValue('2024');
  const paper = papers.getByRole('link', { name: 'E2E DS T2 2024', exact: true });
  await expect(paper).toBeVisible();
  await expectNoSideScroll(page);
  await papers.getByRole('button', { name: 'Save: E2E DS T2 2024' }).click();
  await page.getByRole('link', { name: 'Saved papers' }).click();
  await expect(page.getByRole('list', { name: 'Files', exact: true }).getByRole('link', { name: 'E2E DS T2 2024', exact: true })).toBeVisible();
  await page.goto('/papers');
  await page.getByRole('link', { name: 'Share a paper' }).click();
  await expect(page.getByRole('button', { name: 'Submit for approval' })).toBeVisible();
  expect(problems).toEqual([]);
});

test('a reply is marked helpful, reported, and hidden with a reason its author can read', async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  const [asker, answerer] = [mail('asker', info), mail('answerer', info)];
  await fresh(page, asker, '/community');
  const other = await browser.newPage();
  await fresh(other, answerer, '/community');
  const [askerRow, answererRow] = await Promise.all([asker, answerer].map(email => db.user.findUniqueOrThrow({ where: { email } })));
  const thread = await db.discussion.create({ data: { title: `E2E which book for graphs ${info.project.name}?`, body: 'Looking for one with worked examples.', authorId: askerRow.id } });
  await db.discussionReply.create({ data: { discussionId: thread.id, authorId: answererRow.id, body: 'Try the library copy first.' } });
  const reply = await db.discussionReply.findFirstOrThrow({ where: { discussionId: thread.id } });

  await page.goto(`/community/${thread.id}`);
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', 'Looking for one with worked examples.');
  const helpful = page.getByRole('button', { name: /^Helpful/ });
  await helpful.click();
  await expect(helpful).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => db.vaultVote.count({ where: { userId: askerRow.id, itemId: `r_${reply.id}` } })).toBe(1);
  await page.reload();
  await expect(helpful).toHaveText(/Helpful \(1\)/);
  // A failed vote goes back to what it was.
  await page.route('**/helpful', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"DATABASE_UNAVAILABLE"}' }));
  await helpful.click();
  await expect(page.getByText('Your vote was not saved')).toBeVisible();
  await expect(helpful).toHaveText(/Helpful \(1\)/);
  await page.unroute('**/helpful');

  await other.goto(`/community/${thread.id}`);
  await expect(other.getByRole('button', { name: /^Helpful/ })).toHaveCount(0);
  const origin = new URL(page.url()).origin;
  const vote = target => other.request.put(`/api/community/replies/${target}/helpful`, { headers: { origin }, data: { helpful: true } });
  expect((await vote(reply.id)).status()).toBe(403);
  expect((await other.request.post('/api/community/moderate', { headers: { origin }, data: { targetType: 'REPLY', targetId: reply.id, action: 'HIDE' } })).status()).toBe(403);

  await page.locator(`#reply-${reply.id}`).getByRole('button', { name: 'Report' }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('This is off topic.');
  await page.getByRole('dialog').getByRole('button').last().click();
  await expect.poll(() => db.discussionReport.count({ where: { replyId: reply.id } })).toBe(1);

  const admin = await browser.newPage();
  await signIn(admin, 'e2e-admin@mail.jiit.ac.in', '/admin?tab=reports');
  const row = admin.getByRole('listitem').filter({ hasText: 'This is off topic.' }).filter({ hasText: 'Try the library copy first.' });
  await row.getByRole('button', { name: 'Hide content' }).click();
  await admin.getByRole('dialog').getByRole('textbox').fill('Off topic');
  await admin.getByRole('dialog').getByRole('button', { name: 'Hide', exact: true }).click();
  await expect.poll(async () => (await db.discussionReply.findUniqueOrThrow({ where: { id: reply.id } })).isHidden).toBe(true);
  await admin.close();

  await other.reload();
  await expect(other.getByText('Hidden: Off topic')).toBeVisible();
  await page.reload();
  await expect(page.getByText('This reply was hidden by a moderator.')).toBeVisible();
  await expect(page.getByText('Try the library copy first.')).toHaveCount(0);
  await other.close();
  await db.discussion.delete({ where: { id: thread.id } });
});
