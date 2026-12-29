import { expect } from '@playwright/test';
import { db, signIn, test } from './helpers.mjs';

test('health details are for administrators, and say whose figures they are', async ({ page }, info) => {
  const email = `e2e-health-${info.project.name}@mail.jiit.ac.in`;
  const open = await page.request.get('/api/health');
  expect(open.headers()['x-powered-by']).toBeUndefined();
  const body = await open.json();
  expect(Object.keys(body).sort()).toEqual(['services', 'status']);
  expect(Object.keys(body.services).sort()).toEqual(['auth', 'cache', 'database', 'schema']);
  expect((await page.request.get('/api/health?details=1')).status()).toBe(401);

  await signIn(page, email, '/dashboard');
  expect((await page.request.get('/api/health?details=1')).status()).toBe(403);

  await db.user.update({ where: { email }, data: { role: 'ADMIN' } });
  const details = await page.request.get('/api/health?details=1');
  expect(details.status()).toBe(200);
  expect((await details.json()).details.figures).toMatchObject({ scope: 'instance', why: 'redis_not_configured' });
  await page.goto('/admin?tab=health');
  await expect(page.getByRole('region', { name: 'Speed' }).getByText(/^One server only/)).toBeVisible();
});
