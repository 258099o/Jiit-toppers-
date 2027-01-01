import { expect } from '@playwright/test';
import { test } from './helpers.mjs';

test('manual interface and real-time sky stay independent', async ({ page }) => {
  // Keep the lightweight sky so this covers the fallback as well as the phone CSS.
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.addInitScript(() => {
    localStorage.setItem('jt-performance', '"lite"');
    sessionStorage.setItem('jt-intro', '1');
    // Model a returning visitor who previously dismissed the weekly sign-in
    // reminder. Accelerating a virtual clock through a modal exit animation
    // can leave Playwright waiting on an inert dialog, unrelated to sky/theme.
    if (!localStorage.getItem('jt-signin-nudge')) {
      localStorage.setItem('jt-signin-nudge', String(Date.parse('2027-01-01T08:30:00Z')));
    }
  });
  await page.clock.install({ time: new Date('2027-01-01T08:30:00Z') }); // 2 pm IST
  await page.goto('/');
  const root = page.locator('html');
  const background = () => page.locator('.world').evaluate(el => ({
    sky: getComputedStyle(el).backgroundImage,
    veil: getComputedStyle(el.querySelector('.world-veil')).backgroundImage,
  }));
  await expect(root).toHaveAttribute('data-sky', 'day');
  await expect(root).toHaveAttribute('data-theme', 'light');
  const day = await background();
  const lightSurface = await root.evaluate(el => getComputedStyle(el).getPropertyValue("--bg"));
  await page.getByRole('button', { name: 'Theme: Light. Switch to Dark.' }).click();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveAttribute('data-sky', 'day');
  expect(await background()).toEqual(day);
  expect(await root.evaluate(el => getComputedStyle(el).getPropertyValue("--bg"))).not.toEqual(lightSurface);
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveAttribute('data-sky', 'day');

  // The initial HTML already has the stored theme, but the clock interval is
  // registered by React after hydration. Observe the hydrated toggle first.
  await expect(page.getByRole('button', { name: 'Theme: Dark. Switch to Light.' })).toBeVisible();

  // Move the clock forward without reloading or touching the theme toggle.
  await page.clock.setSystemTime(new Date('2027-01-01T16:30:00Z')); // 10 pm IST
  await expect(async () => {
    // If hydration completed during the first clock jump, its new interval
    // still needs a full minute of simulated time.
    await page.clock.fastForward(61_000);
    await expect(root).toHaveAttribute('data-sky', 'night', { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await expect(root).toHaveAttribute('data-theme', 'dark');
  const night = await background();
  expect(night.sky).not.toEqual(day.sky);
  await page.getByRole('button', { name: 'Theme: Dark. Switch to Light.' }).click();
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(root).toHaveAttribute('data-sky', 'night');
  expect(await background()).toEqual(night);
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(root).toHaveAttribute('data-sky', 'night');
});
