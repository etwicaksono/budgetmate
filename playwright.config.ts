import { defineConfig, devices } from '@playwright/test';

const localPort = Number(process.env['PLAYWRIGHT_PORT'] ?? '3100');
if (!Number.isInteger(localPort) || localPort < 1 || localPort > 65535) {
  throw new Error('PLAYWRIGHT_PORT must be a valid TCP port');
}
const baseURL = process.env['PLAYWRIGHT_BASE_URL'] ?? `http://127.0.0.1:${localPort}`;
// Origin the API CSRF gate trusts for the test server (NEXT_PUBLIC_APP_URL).
// Process env wins over .env files in Next.js, so the auth e2e specs can pin it.
const trustedOrigin = process.env['PLAYWRIGHT_TRUSTED_ORIGIN'] ?? new URL(baseURL).origin;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: process.env['CI'] ? 1 : 0,
  reporter: 'list',
  outputDir: './node_modules/.cache/playwright-output',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  ...(process.env['PLAYWRIGHT_BASE_URL'] ? {} : {
    webServer: {
      command: `npm run dev -- --hostname 127.0.0.1 --port ${localPort}`,
      env: { ...process.env, NEXT_PUBLIC_APP_URL: trustedOrigin },
      url: baseURL,
      reuseExistingServer: !process.env['CI'] && process.env['AUTH_DATABASE_TESTS'] !== '1',
      timeout: 120_000,
    },
  }),
});
