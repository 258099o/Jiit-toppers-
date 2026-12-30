import { expect } from '@playwright/test';
import { db, expectNoSideScroll, signIn, test, watchForErrors } from './helpers.mjs';

test.afterAll(() => db.$disconnect());
const KEY = 'jiit-toppers:timetable:v1';
const classes = [
  { id: 'a1', day: 1, start: '10:00', end: '10:50', subject: 'E2E Signals', code: '15B11EC411', kind: 'lecture', room: 'G1', teacher: 'Dr. E2E' },
  { id: 'a2', day: 3, start: '11:00', end: '11:50', subject: 'E2E Circuits', code: '', kind: 'lab', room: 'BEL1', teacher: '' },
];

test('one student shares a timetable, a classmate uses it, and another batch never sees it', async ({ page, browser }, info) => {
  test.setTimeout(150_000);
  const problems = watchForErrors(page);
  // Each run has its own batch, so the desktop and phone runs do not meet.
  const batch = info.project.name === 'phone' ? 'Z91' : 'Z92';
  const email = who => `e2e-batch-${who}-${info.project.name}@mail.jiit.ac.in`;
  await db.batchTimetable.deleteMany({ where: { batch } });
  // A timetable from an earlier run would come back with the account.
  await db.user.deleteMany({ where: { email: { in: [email('sharer'), email('classmate')] } } });

  await signIn(page, email('sharer'), '/account');
  await page.getByLabel('Class batch').fill('seven');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('A batch looks like B7 or A15')).toBeVisible();
  await page.getByLabel('Class batch').fill(`${batch[0].toLowerCase()}-${batch.slice(1)}`);
  await page.getByLabel('Current semester').selectOption('4');
  await page.getByLabel('Campus').selectOption('62');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect.poll(async () => (await db.user.findUnique({ where: { email: email('sharer') } }))?.batch).toBe(batch);
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify(classes)]);
  await page.goto('/timetable');
  await page.getByRole('switch', { name: `Share with batch ${batch}` }).click();
  await expect.poll(() => db.batchTimetable.count({ where: { batch } })).toBe(1);
  await expectNoSideScroll(page);

  const classmate = await (await browser.newContext({ baseURL: new URL(page.url()).origin })).newPage();
  await signIn(classmate, email('classmate'), '/dashboard');
  await db.user.update({ where: { email: email('classmate') }, data: { currentSemester: 4, batch: null, campus: { connect: { code: '62' } } } });
  await classmate.goto('/dashboard');
  await classmate.getByLabel('Which batch are you in?').fill(batch);
  await classmate.getByRole('button', { name: 'Find my timetable' }).click();
  await expect(classmate.getByText(`Batch ${batch}’s timetable is ready`).or(classmate.getByText(`Batch ${batch}'s timetable is ready`))).toBeVisible();
  await expect(classmate.getByText(/shared by one classmate: E2E Signals, E2E Circuits/)).toBeVisible();
  // Nothing in the answer says whose it was.
  const answer = await (await classmate.request.get('/api/timetable/batch')).text();
  expect(answer).not.toContain('sharer');
  expect(answer).not.toMatch(/userId|email/);
  await classmate.getByRole('button', { name: 'Use this timetable' }).click();
  await classmate.getByRole('button', { name: 'Mon', exact: true }).click();
  await expect(classmate.getByText('E2E Signals')).toBeVisible();
  await expectNoSideScroll(classmate);

  // A different semester with the same batch letter is a different class.
  await db.user.update({ where: { email: email('classmate') }, data: { currentSemester: 6 } });
  expect((await (await classmate.request.get('/api/timetable/batch')).json()).timetable).toBeNull();
  // The batch cannot be named in the request.
  const origin = new URL(page.url()).origin;
  expect((await classmate.request.put('/api/timetable/batch', { headers: { origin }, data: { batch, slots: [] } })).status()).toBe(400);

  await page.getByRole('switch', { name: `Share with batch ${batch}` }).click();
  await expect.poll(() => db.batchTimetable.count({ where: { batch } })).toBe(0);
  await classmate.context().close();
  expect(problems).toEqual([]);
});
