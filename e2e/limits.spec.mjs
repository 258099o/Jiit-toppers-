import { expect, test } from '@playwright/test';

/** Each test calls from its own made-up address, so it uses up nobody else's limit. */
const from = address => ({ 'x-real-ip': address });
const range = { desktop: 1, phone: 2 };

async function signIn(playwright, baseURL, email, address) {
  const context = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { origin: baseURL, ...from(address) } });
  const response = await context.post('/api/auth/sign-in/email-otp', { data: { email, otp: '424242' } });
  expect(response.ok()).toBe(true);
  return context;
}

test('a student who hits a limit does not lock out others on the same Wi-Fi', async ({ playwright, baseURL }, info) => {
  const address = `203.0.113.${range[info.project.name]}`;
  const busy = await signIn(playwright, baseURL, `limits-busy-${info.project.name}@mail.jiit.ac.in`, address);
  const other = await signIn(playwright, baseURL, `limits-other-${info.project.name}@mail.jiit.ac.in`, address);

  for (let i = 0; i < 10; i += 1) expect((await busy.get('/api/academic/export')).status()).toBe(200);
  const refused = await busy.get('/api/academic/export');
  expect(refused.status()).toBe(429);
  const wait = Number(refused.headers()['retry-after']);
  expect(wait).toBeGreaterThan(0);
  expect(wait).toBeLessThanOrEqual(60);
  expect(await refused.json()).toEqual({ error: 'RATE_LIMITED', message: 'Too many requests. Please try again in a minute.' });

  expect((await other.get('/api/academic/export')).status()).toBe(200);
  await busy.dispose();
  await other.dispose();
});

test('guessing sign-in codes for one email stops, even from a new address', async ({ request, baseURL }, info) => {
  const guess = (email, address, options = {}) => request.post('/api/auth/sign-in/email-otp', { headers: { origin: baseURL, ...from(address), ...options.headers }, data: options.data ?? { email, otp: '000000' } });
  const net = `198.51.100.${range[info.project.name]}`;
  const victim = `limits-victim-${info.project.name}@mail.jiit.ac.in`;
  for (let i = 0; i < 10; i += 1) expect((await guess(victim, `${net}${i}`)).status()).not.toBe(429);
  const refused = await guess(victim.toUpperCase(), `${net}0`);
  expect(refused.status()).toBe(429);
  expect(Number(refused.headers()['retry-after'])).toBeGreaterThan(60);
  expect((await guess(`limits-next-${info.project.name}@mail.jiit.ac.in`, `${net}0`)).status()).not.toBe(429);

  const form = await guess(victim, `${net}1`, { headers: { 'content-type': 'application/x-www-form-urlencoded' }, data: `email=${encodeURIComponent(victim)}&otp=000000` });
  expect(form.status()).toBe(400);
});
