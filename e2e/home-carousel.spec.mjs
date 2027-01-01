import { expect } from '@playwright/test';
import { expectNoSideScroll, test } from './helpers.mjs';

test('carousel cards stay legible in both themes while the orbit still moves', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    localStorage.setItem('jt-theme', 'light');
    // A returning visitor has already dismissed the unrelated weekly sign-in prompt.
    localStorage.setItem('jt-signin-nudge', String(Date.now()));
  });
  await page.goto('/');
  await expect(page.locator('.intro-screen')).toBeHidden();
  const showcase = page.getByRole('region', { name: 'Workspace showcase' });
  const cards = showcase.locator('.home-feature-card');
  await expect(cards).toHaveCount(5);
  await showcase.scrollIntoViewIfNeeded();
  // Let the normal orbit run, rather than disabling animation for this test.
  await page.mouse.move(0, 0);
  await expect.poll(() => cards.first().evaluate(el => el.style.transform)).toContain('translate3d');
  const before = await cards.first().evaluate(el => el.style.transform);
  await expect.poll(() => cards.first().evaluate(el => el.style.transform)).not.toBe(before);

  const checkPalette = async (theme) => {
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const results = await cards.evaluateAll(elements => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const rgba = color => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        return Array.from(ctx.getImageData(0, 0, 1, 1).data);
      };
      const luminance = rgb => rgb.slice(0, 3).map(x => x / 255).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
        .reduce((sum, x, index) => sum + x * [0.2126, 0.7152, 0.0722][index], 0);
      const contrast = (a, b) => {
        const [lo, hi] = [luminance(a), luminance(b)].sort((x, y) => x - y);
        return (hi + 0.05) / (lo + 0.05);
      };
      return elements.map(card => {
        const style = getComputedStyle(card);
        const stops = [...style.backgroundImage.matchAll(/rgba?\([^)]*\)/g)].map(match => rgba(match[0]));
        const labels = ['.home-feature-copy h3', '.home-feature-copy p', '.home-feature-eyebrow', '.home-feature-link', '.home-feature-index'];
        const textContrast = labels.map(label => Math.min(...stops.map(stop => contrast(rgba(getComputedStyle(card.querySelector(label)).color), stop))));
        const iconContrast = ['.home-feature-icon', '.home-feature-art-core'].map(label => {
          const icon = getComputedStyle(card.querySelector(label));
          return contrast(rgba(icon.color), rgba(icon.backgroundColor));
        });
        return { title: card.querySelector('h3').textContent, stops, textContrast, iconContrast, opacity: Number(style.opacity), front: card.dataset.front === 'true', compact: card.parentElement.clientWidth < 680 };
      });
    });
    for (const card of results) {
      expect(card.stops, card.title).toHaveLength(2);
      expect(card.stops.every(stop => stop[3] === 255), card.title).toBe(true);
      for (const ratio of card.textContrast) expect(ratio, `${theme}: ${card.title} text`).toBeGreaterThanOrEqual(4.5);
      for (const ratio of card.iconContrast) expect(ratio, `${theme}: ${card.title} icon`).toBeGreaterThanOrEqual(3);
      if (!card.compact || card.front) expect(card.opacity, card.title).toBeGreaterThanOrEqual(0.95);
    }
    expect(results.some(card => card.front)).toBe(true);
    await expectNoSideScroll(page);
  };
  await test.step('light palette', () => checkPalette('light'));
  await page.getByRole('button', { name: 'Theme: Light. Switch to Dark.' }).click();
  await test.step('dark palette', () => checkPalette('dark'));

  const academics = showcase.getByRole('button', { name: 'Show Academics' });
  await academics.click();
  await expect(academics).toHaveAttribute('aria-pressed', 'true');
  const academicsCard = cards.filter({ has: page.getByRole('heading', { name: 'Academics', exact: true }) });
  await expect(academicsCard).toHaveAttribute('data-front', 'true');
  await expect(academicsCard.getByRole('link', { name: 'Explore academics' })).toHaveAttribute('href', '/academics');
  await showcase.getByRole('button', { name: 'Next feature' }).click();
  await expect(showcase.getByRole('button', { name: 'Show Study Vault' })).toHaveAttribute('aria-pressed', 'true');
});
