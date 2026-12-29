import { expect } from '@playwright/test';
import { test } from './helpers.mjs';

// On a slow phone the page shows well before its scripts arrive, and people start typing straight away.
// Each field also names something the page only does once it knows about the text.
const FIELDS = [
  ['/sign-in', 'textbox', /email/i, 'early@mail.jiit.ac.in', page => expect(page.getByRole('button', { name: 'Email me a sign-in code' })).toBeEnabled()],
  ['/vault', 'searchbox', 'Find a subject', 'data struct', page => expect(page.getByText(/subjects? match/)).toBeVisible()],
  ['/hackathons', 'searchbox', 'Search hackathons', 'noida', () => {}],
  ['/calendar', 'searchbox', 'Search academic calendar', 'holi', page => expect(page.getByRole('button', { name: 'Clear search' })).toBeVisible()],
];

for (const [path, role, name, text, acted] of FIELDS) {
  test(`text typed on ${path} before its scripts arrive is kept`, async ({ page }) => {
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await page.route(/\/_next\/static\/.*\.js/, async route => { await held; await route.continue(); });
    await page.goto(path, { waitUntil: 'commit' });
    const field = page.getByRole(role, { name });
    await field.fill(text);
    release();
    // Set once React owns the field, which is when typed text used to vanish.
    await expect.poll(() => field.evaluate(el => Object.keys(el).some(key => key.startsWith('__reactProps')))).toBe(true);
    await page.waitForTimeout(500);
    await expect(field).toHaveValue(text);
    await acted(page);
  });
}
