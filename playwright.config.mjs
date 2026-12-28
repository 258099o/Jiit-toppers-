import { defineConfig, devices } from '@playwright/test';

/**
 * Browser journeys against a production build and a throwaway PostgreSQL
 * database (E2E_DATABASE_URL, never the live one). Build first, then:
 *   npm run test:e2e
 * Set E2E_CHANNEL=msedge or chrome to use an installed browser.
 */
const port = Number(process.env.E2E_PORT || 3210);
const controlPort = port + 1;
const database = process.env.E2E_DATABASE_URL;
if (!database) throw new Error('Set E2E_DATABASE_URL to a throwaway database with the migrations applied.');
const secret = 'e2e-only-value-never-used-outside-the-test-run';
const channel = process.env.E2E_CHANNEL || undefined;
process.env.E2E_CONTROL_URL = `http://127.0.0.1:${controlPort}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: '*.spec.mjs',
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure', screenshot: 'only-on-failure', serviceWorkers: 'block' },
  projects: [
    { name: 'setup', testMatch: 'admin.spec.mjs', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'desktop', testIgnore: 'admin.spec.mjs', dependencies: ['setup'], use: { ...devices['Desktop Chrome'], channel } },
    { name: 'phone', testIgnore: 'admin.spec.mjs', dependencies: ['setup'], use: { ...devices['Pixel 7'], channel } },
  ],
  webServer: {
    command: `node --require ./e2e/stubs.cjs node_modules/next/dist/bin/next start --port ${port}`,
    url: `http://localhost:${port}/robots.txt`,
    timeout: 60_000,
    reuseExistingServer: false,
    stdout: 'pipe',
    env: {
      DATABASE_URL: database,
      NEON_AUTH_BASE_URL: 'https://auth.e2e.test/neondb/auth',
      NEON_AUTH_COOKIE_SECRET: secret,
      GOOGLE_SIGNIN_DIRECT: 'true', GOOGLE_SIGNIN_CLIENT_ID: 'e2e-signin-client', GOOGLE_SIGNIN_CLIENT_SECRET: 'e2e-client',
      DRIVE_VAULT_CLIENT_ID: 'e2e-client', DRIVE_VAULT_CLIENT_SECRET: 'e2e-client', DRIVE_VAULT_TOKEN_SECRET: secret,
      GOOGLE_CLASSROOM_CLIENT_ID: '', GOOGLE_CLASSROOM_CLIENT_SECRET: '', CLASSROOM_TOKEN_SECRET: '',
      UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', VERCEL_OIDC_TOKEN: '',
      E2E_CONTROL_PORT: String(controlPort),
    },
  },
});
