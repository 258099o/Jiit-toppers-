import { devices, expect } from '@playwright/test';
import { MARKS_PAGE, makePdf } from '../tests/fixtures/make-pdf.mjs';
import { expectNoSideScroll, test, watchForErrors } from './helpers.mjs';

/**
 * My JIIT without an add-on: a copied portal page or its PDF, read in the
 * browser. Every page here is made up; the headings follow lib/portal/protocol.mjs.
 */
const HEADINGS = 'Sr No\tSubject\tAttendance (Lecture & Tutorial)(%)\tLecture(%)\tTutorial(%)\tPractical(%)';
const GOOD = ['Semester\t2026ODDSEM', HEADINGS, '1\tDATA STRUCTURES(15B11CI311)\t82.5\t85\t75\t', '2\tPHYSICS(15B11PH111)\t70\t70\t70\t'].join('\n');
const PARTIAL = `${GOOD}\n3\tMATHEMATICS(15B11MA111)\t182\t85\t75\t`;
const WRONG = 'Hello, my attendance is about 80% I think.';

const record = page => page.evaluate(() => JSON.parse(localStorage.getItem('jiit-toppers:jiit-record:v1') ?? 'null'));

/** Opens the import form, wherever this device keeps it. */
async function openImport(page) {
  await page.goto('/portal');
  const box = page.getByLabel('Paste it here.');
  await expect(page.locator('#portal-connect-title')).toBeVisible();
  if (!(await box.isVisible())) await page.getByText('Other ways to connect').click();
  await expect(box).toBeVisible();
  return box;
}

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem('jt-signin-nudge', String(Date.now())));
});

test('one recommended way for this device, and no bookmark', async ({ page }, info) => {
  await page.goto('/portal');
  await expect(page.locator('#portal-connect-title')).toHaveText(info.project.name === 'phone' ? 'Bring a page from the JIIT portal' : 'Connect with your JIIT Google sign-in');
  if (info.project.name === 'phone') await expect(page.getByText('Have a computer?')).toBeVisible();
  else await expect(page.getByRole('link', { name: 'Download the add-on' })).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/bookmark/i);
  await expectNoSideScroll(page);
});

test('a copied page is checked, corrected and saved as the student’s own import', async ({ page }) => {
  const problems = watchForErrors(page);
  const sent = [];
  page.on('request', request => { if (request.method() === 'POST' && request.postData()?.includes('DATA STRUCTURES')) sent.push(request.url()); });
  await (await openImport(page)).fill(GOOD);
  await page.getByRole('button', { name: 'Read this page' }).click();
  await expect(page.getByRole('heading', { name: 'Check your attendance' })).toBeFocused();
  expect(await record(page)).toBeNull();
  await expectNoSideScroll(page);

  await page.getByLabel('Attended, Physics').fill('41');
  await page.getByLabel('Held, Physics').fill('40');
  await page.getByRole('button', { name: 'Save to My JIIT' }).click();
  await expect(page.getByText('Attended can’t be more than held')).toBeVisible();
  expect(await record(page)).toBeNull();
  await page.getByLabel('Attended, Physics').fill('26');
  await page.getByRole('button', { name: 'Save to My JIIT' }).click();

  const card = page.getByRole('region', { name: 'Attendance', exact: true });
  await expect(card.getByText(/Imported by you on/)).toBeVisible();
  await expect(card).not.toContainText(/synced|live|verified/i);
  await expect(card.getByRole('listitem').filter({ hasText: 'Physics' })).toContainText('Attend the next 16');
  await expect(card.getByRole('listitem').filter({ hasText: 'Data Structures' })).toContainText('At or above 75%');
  const saved = await record(page);
  expect(saved.attendance.source).toBe('import');
  expect(saved.attendance.semesterCode).toBe('2026ODDSEM');
  expect(sent, 'what was pasted never leaves the browser').toEqual([]);
  expect(problems).toEqual([]);
});

test('a partly readable page says what was left out, and a wrong one is refused', async ({ page }) => {
  const box = await openImport(page);
  await box.fill(PARTIAL);
  await page.getByRole('button', { name: 'Read this page' }).click();
  await expect(page.getByText('1 row was left out')).toBeVisible();
  await expect(page.getByLabel('Subject, Mathematics')).toHaveCount(0);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByLabel('Paste it here.').fill(WRONG);
  await page.getByRole('button', { name: 'Read this page' }).click();
  await expect(page.getByText('No portal table with column headings was found in that.')).toBeVisible();
  await expect(page.getByText(/select the whole page including the column headings/)).toBeVisible();
  expect(await record(page)).toBeNull();
});

test('the portal’s marks PDF is read in the browser, and other files are refused', async ({ page }) => {
  await openImport(page);
  const picker = page.getByLabel('Portal PDF');
  await picker.setInputFiles({ name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a pdf') });
  await expect(page.getByText('That file is not a PDF.')).toBeVisible();
  await picker.setInputFiles({ name: 'marks.pdf', mimeType: 'application/pdf', buffer: Buffer.from(makePdf([MARKS_PAGE])) });
  await expect(page.getByRole('heading', { name: 'Check your marks' })).toBeVisible();
  await expect(page.getByLabel('Marks, Data Structures')).toHaveValue('14.5');
  await page.getByRole('button', { name: 'Save to My JIIT' }).click();
  await expect(page.getByText(/Imported by you on/).first()).toBeVisible();
  expect((await record(page)).marks).toMatchObject({ source: 'import', semesterCode: '2026ODDSEM' });
});

test.describe('on an iPhone', () => {
  test.use({ userAgent: devices['iPhone 15'].userAgent, viewport: { width: 375, height: 667 } });
  test('import comes first, with the computer as the easier way', async ({ page }) => {
    await page.goto('/portal');
    await expect(page.locator('#portal-connect-title')).toHaveText('Bring a page from the JIIT portal');
    await expect(page.getByText('Have a computer?')).toBeVisible();
    await expect(page.getByLabel('Paste it here.')).toBeVisible();
    await expect(page.getByText('Other ways to connect')).toHaveCount(0);
    await expectNoSideScroll(page);
  });
});

test.describe('shared to the installed app', () => {
  test.use({ serviceWorkers: 'allow' });

  /** What Android's share sheet does: a form post that opens the app. */
  const share = (page, fields) => page.evaluate(async ({ text, pdf, type }) => {
    const form = Object.assign(document.createElement('form'), { method: 'post', action: '/portal/share', enctype: 'multipart/form-data' });
    const add = (name, value) => { const input = Object.assign(document.createElement('textarea'), { name, value }); form.append(input); };
    if (text) add('text', text);
    if (pdf) {
      const files = new DataTransfer();
      files.items.add(new File([new Uint8Array(pdf)], 'marks.pdf', { type }));
      const input = Object.assign(document.createElement('input'), { type: 'file', name: 'file' });
      input.files = files.files;
      form.append(input);
    }
    document.body.append(form);
    form.submit();
  }, fields);

  test('text and PDFs open for checking; anything else is turned away', async ({ page }) => {
    await page.goto('/portal');
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise(done => navigator.serviceWorker.addEventListener('controllerchange', done, { once: true }));
    });
    await share(page, { text: GOOD });
    await expect(page.getByRole('heading', { name: 'Check your attendance' })).toBeVisible();
    expect(new URL(page.url()).search).toBe('');
    expect(await page.evaluate(() => caches.has('jt-share')), 'taken once, then gone').toBe(false);

    await share(page, { pdf: [...makePdf([MARKS_PAGE])], type: 'application/pdf' });
    await expect(page.getByRole('heading', { name: 'Check your marks' })).toBeVisible();

    await share(page, { pdf: [77, 90], type: 'application/x-msdownload' });
    await expect(page.getByText('Only text and PDF files can be shared to My JIIT.')).toBeVisible();
    expect(await record(page)).toBeNull();
  });
});
