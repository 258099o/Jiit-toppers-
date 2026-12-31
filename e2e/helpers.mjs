import { expect, test as base } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

export const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });

/** The browser may only talk to the site under test. */
export const test = base.extend({
  context: async ({ context }, provide) => {
    await context.route(url => !['localhost', '127.0.0.1'].includes(url.hostname) && url.protocol.startsWith('http'), route => route.abort());
    await provide(context);
  },
});

/** Signs in the way a student does: email address, then the code. */
export async function signIn(page, email, next = '/dashboard') {
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByRole('textbox', { name: /email/i }).fill(email);
  await page.getByRole('button', { name: 'Email me a sign-in code' }).click();
  await page.getByLabel(/code from the email/i).fill('424242');
  await page.getByRole('button', { name: 'Sign in with code' }).click();
  await page.waitForURL(url => url.pathname === next.split('?')[0]);
}

export const ADMIN = 'e2e-admin@mail.jiit.ac.in';
let adminCookies;

/** Signs the admin in once and reuses that session: one email gets only eight codes in 15 minutes. */
export async function signInAsAdmin(page, next = '/dashboard') {
  if (adminCookies) {
    await page.context().addCookies(adminCookies);
    await page.goto(next);
    return;
  }
  await signIn(page, ADMIN, next);
  adminCookies = await page.context().cookies();
}

/** Collects anything that would show up as broken in the browser console. */
export function watchForErrors(page) {
  const problems = [];
  page.on('pageerror', error => {
    // Chrome reports this when a journey leaves a page while its fade is still running; the page itself is fine.
    if (/^Transition was (aborted|skipped)/.test(error.message)) return;
    problems.push(`Uncaught: ${error.message}`);
  });
  page.on('response', response => {
    if (response.status() >= 500 && new URL(response.url()).hostname === 'localhost') problems.push(`${response.status()} ${new URL(response.url()).pathname}`);
  });
  return problems;
}

/** Nothing may stick out sideways. */
export async function expectNoSideScroll(page) {
  const { wide, view } = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth, view: document.documentElement.clientWidth }));
  expect(wide, `${page.url()} is wider than the screen`).toBeLessThanOrEqual(view + 1);
  // The page hides sideways overflow, so also look for forms and cards that stick out of the card around them.
  const spilled = await page.evaluate(() => [...document.querySelectorAll('main :is(.card, .jt-card, form, section)')].flatMap(inner => {
    const outer = inner.parentElement?.closest('.card, .jt-card, .legacy-ui');
    if (!outer || !inner.offsetWidth) return [];
    const over = inner.getBoundingClientRect().right - outer.getBoundingClientRect().right;
    return over > 1 ? [`${inner.className} by ${Math.round(over)}px`] : [];
  }));
  expect(spilled, `${page.url()} has parts outside their card`).toEqual([]);
}
