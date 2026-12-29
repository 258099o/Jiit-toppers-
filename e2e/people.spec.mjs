import { expect } from '@playwright/test';
import { db, expectNoSideScroll, signIn, test, watchForErrors } from './helpers.mjs';

const ADMIN = 'e2e-admin@mail.jiit.ac.in';
test.afterAll(() => db.$disconnect());

test('a new student sets up once and lands on their own subjects, exams and questions', async ({ page }, info) => {
  test.setTimeout(120_000);
  const problems = watchForErrors(page);
  const email = `e2e-setup-${info.project.name}@mail.jiit.ac.in`;
  const question = `E2E which unit matters most ${info.project.name}`;
  await db.user.updateMany({ where: { email }, data: { campusId: null, branchId: null, currentSemester: null, batch: null } });
  await signIn(page, email, '/dashboard');

  const setup = page.getByRole('form', { name: 'Set up your semester' });
  await setup.getByRole('button', { name: 'Show my subjects' }).click();
  await expect(setup.getByRole('alert')).toHaveText('Choose your campus, branch and semester.');
  expect(await db.user.findUniqueOrThrow({ where: { email } })).toMatchObject({ currentSemester: null, branchId: null });
  await setup.getByLabel(/Class batch/).fill('b7');
  for (const [question, answer] of [['Campus', 'Sector 128'], ['Branch', 'Computer Science and Engineering'], ['Semester', 'Semester 3']]) {
    await setup.getByRole('group', { name: question }).getByRole('radio', { name: answer, exact: true }).check({ force: true });
  }
  await setup.getByRole('button', { name: 'Show my subjects' }).click();
  await expect(setup).toBeHidden();
  const saved = await db.user.findUniqueOrThrow({ where: { email }, include: { branch: true, campus: true } });
  expect([saved.campus?.code, saved.branch?.code, saved.currentSemester, saved.batch]).toEqual(['128', 'CSE', 3, 'B7']);
  expect(await page.evaluate(() => localStorage.getItem('jiit-toppers:rooms-campus:v1'))).toBe('"128"');

  const subjects = page.getByRole('region', { name: 'My subjects' });
  await expectNoSideScroll(page);
  const subject = subjects.getByRole('link', { name: 'Data Structures', exact: true });
  await db.exam.deleteMany({ where: { title: 'E2E DS T1' } });
  await db.exam.create({ data: { title: 'E2E DS T1', type: 'T1', subjectLabel: 'data structures', startsAt: new Date(Date.now() + 5 * 864e5), room: 'E2E Hall', syllabus: 'E2E units 1 and 2', trust: 'OFFICIAL', status: 'PUBLISHED' } });
  await subject.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Data Structures' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Coming exams' }).getByText('E2E units 1 and 2')).toBeVisible();

  await page.getByRole('link', { name: 'Ask a question' }).click();
  await expect(page.getByLabel(/^Tags/)).toHaveValue('data-structures');
  await page.getByLabel('Title').fill(question);
  await page.getByLabel('Details').fill('Checking that a subject page collects its own questions.');
  await page.getByRole('button', { name: 'Post' }).click();
  await expect(page.getByRole('heading', { name: question })).toBeVisible();
  await page.goto('/vault/subject/data-structures');
  await expect(page.getByRole('region', { name: 'Questions from students' }).getByRole('link', { name: question })).toBeVisible();
  await expectNoSideScroll(page);
  await db.exam.deleteMany({ where: { title: 'E2E DS T1' } });
  await db.discussion.deleteMany({ where: { title: question } });
  expect(problems).toEqual([]);
});

test('an admin makes a student a contributor, whose links are then listed at once', async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  const email = `e2e-contributor-${info.project.name}@mail.jiit.ac.in`;
  const title = `E2E trusted notes ${info.project.name}`;
  await db.resource.deleteMany({ where: { title } });
  await signIn(page, email, '/account');
  const student = await db.user.findUniqueOrThrow({ where: { email } });

  // Not something a student can reach or grant themselves.
  expect((await page.request.get('/api/admin/people?q=e2e')).status()).toBe(403);
  const origin = new URL(page.url()).origin;
  expect((await page.request.patch(`/api/admin/people/${student.id}`, { headers: { origin }, data: { role: 'ADMIN' } })).status()).toBe(403);

  const admin = await browser.newPage();
  await signIn(admin, ADMIN, '/admin?tab=people');
  await admin.getByLabel('Find a person').fill(email);
  const role = admin.getByLabel(`Role of ${email}`);
  await role.selectOption('CONTRIBUTOR');
  await admin.getByRole('button', { name: 'Change role' }).click();
  await expect(admin.getByText(`${email} is now a contributor`)).toBeVisible();
  await expectNoSideScroll(admin);
  expect(await db.auditEvent.count({ where: { action: 'ROLE_CHANGED', entityId: student.id } })).toBe(1);
  const self = await db.user.findUniqueOrThrow({ where: { email: ADMIN } });
  const own = await admin.request.patch(`/api/admin/people/${self.id}`, { headers: { origin }, data: { role: 'STUDENT' } });
  expect([own.status(), (await own.json()).error]).toEqual([403, 'OWN_ROLE']);
  await admin.close();

  await page.goto('/vault?tab=submit');
  // Typing before the page has taken over is lost, so type until it stays.
  const subject = page.getByLabel('Subject', { exact: true });
  await expect(async () => { await subject.fill('Operating Systems'); await page.waitForTimeout(150); await expect(subject).toHaveValue('Operating Systems', { timeout: 200 }); }).toPass();
  await page.getByLabel('Resource title').fill(title);
  await page.getByLabel('Google Drive link').fill(`https://drive.google.com/file/d/e2eTrusted${info.project.name}001/view`);
  await page.getByRole('button', { name: 'Submit for approval' }).click();
  await expect.poll(() => db.resource.count({ where: { title, status: 'APPROVED', reviewerId: student.id } })).toBe(1);
  await page.goto('/vault?tab=library');
  await page.getByLabel('Search the library').fill(title);
  await expect(page.getByRole('list', { name: 'Files', exact: true }).getByRole('link', { name: title })).toBeVisible();
});
