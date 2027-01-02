import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

test('master timetable picker filters both campuses, downloads original page and loads selected classes', async ({ page, context }) => {
  // The unchanged desktop 3D background can render slowly on software-only CI GPUs.
  test.setTimeout(180_000);
  // This journey represents a returning guest who has dismissed the weekly sign-in prompt.
  // The prompt itself is exercised below on a fresh guest.
  await context.addInitScript(() => localStorage.setItem('jt-signin-nudge', String(Date.now())));
  await page.goto('/timetable');
  await expect(page.getByRole('heading',{level:1,name:'Timetable'})).toBeVisible();
  await page.getByRole('button',{name:'Pick Batch'}).first().click();
  const dialog=page.getByRole('dialog',{name:'Select Your Timetable'});
  await expect(dialog.getByLabel('Campus')).toBeVisible();
  await dialog.getByLabel('Campus').selectOption('128');
  await dialog.getByLabel('Programme').selectOption('B.Tech');
  await dialog.getByLabel('Semester').selectOption('2');
  await dialog.getByLabel('Batch / section').selectOption({label:'F31'});
  await expect(dialog.getByText('Source page 338')).toBeVisible();
  await expect(dialog.getByText(/regular sessions/)).toBeVisible();
  const download=page.waitForEvent('download');
  await dialog.getByRole('button',{name:'Download PDF'}).click();
  expect((await download).suggestedFilename()).toBe('JIIT-Even-2027-Sector-128-B.Tech-Sem-2-F31.pdf');
  await dialog.getByRole('checkbox',{name:/I checked source warnings/}).check();
  await dialog.getByRole('button',{name:/Load \d+ classes/}).click();
  await expect(dialog).toHaveCount(0);
  const active=await page.evaluate(()=>JSON.parse(localStorage.getItem('jiit-toppers:timetable:v1')));
  expect(active.some(x=>x.code==='24B15CS121'&&x.start==='09:00'&&x.end==='10:50')).toBeTruthy();
  await page.goto('/timetable?tab=week');
  await expect(page.getByRole('heading',{level:1,name:'Timetable'})).toBeVisible();
  const grid=page.getByRole('grid',{name:'Weekly class timetable grid'});
  await expect(grid).toBeVisible();
  const lab=grid.locator('.tt-matrix-block').filter({hasText:'24B15CS121'});
  await expect(lab).toContainText('1h 50m');
  await expect(lab).toContainText('10:50');
  await page.getByRole('tab',{name:'Customize'}).click();
  await expect(page.getByRole('heading',{level:1,name:'Timetable'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Export CSV'})).toBeEnabled();
  const date=page.getByLabel('First day of term');
  await date.fill('2027-01-04');
  await expect(date).toHaveValue('2027-01-04');
  const calendarButton=page.getByRole('button',{name:'Download calendar (.ics)'});
  await expect(calendarButton).toBeEnabled();
  const [calendarFile]=await Promise.all([page.waitForEvent('download',{timeout:30_000}),calendarButton.click()]);
  expect(await readFile(await calendarFile.path(),'utf8')).toMatch(/DTEND;TZID=Asia\/Kolkata:20270104T105000/);
  await page.getByRole('tab',{name:'Today'}).click();
  const search=page.getByPlaceholder('Search subject, code, room or faculty…');
  await expect(page.getByRole('button',{name:/Sem 2 · F31/}).first()).toBeVisible();
  await search.fill('24D11CS215');
  await expect(page.getByRole('region',{name:'Cross-batch search results'}).getByText(/Diploma CSE\/IT/).first()).toBeVisible();
  await search.fill('');
  await page.getByRole('button',{name:/Sem 2 · F31/}).first().click();
  await dialog.getByLabel('Campus').selectOption('62');
  await dialog.getByLabel('Programme').selectOption('BCA');
  await dialog.getByLabel('Semester').selectOption('6');
  await dialog.getByLabel('Batch / section').selectOption({label:'BCA1'});
  await expect(dialog.getByText('Source page 256')).toBeVisible();
  await expect(dialog.getByLabel('Find registered course / elective')).toBeVisible();
  await expect(dialog.getByRole('button',{name:/Load \d+ classes/})).toBeDisabled();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
});

// A first-time visitor must be able to finish using the picker without an
// unrelated modal stealing focus or clicks at the twenty-second mark.
test('fresh guest sign-in prompt waits for the timetable picker to close', async ({page}) => {
  test.setTimeout(120_000);
  await page.goto('/timetable');
  await page.getByRole('button',{name:'Pick Batch'}).first().click();
  const picker=page.getByRole('dialog',{name:'Select Your Timetable'});
  await expect(picker).toBeVisible();
  await expect(picker.getByText(/regular sessions/)).toBeVisible();
  await page.waitForTimeout(21_000);
  const nudge=page.getByRole('dialog',{name:'Sign in for the full experience'});
  await expect(nudge).toHaveCount(0);
  await picker.getByRole('button',{name:'Cancel'}).click();
  await expect(picker).toHaveCount(0);
  await expect(nudge).toBeVisible({timeout:15_000});
  await nudge.getByRole('button',{name:'Not now'}).click();
  await expect(nudge).toHaveCount(0);
});
