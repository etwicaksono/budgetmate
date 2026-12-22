import { expect, test } from '@playwright/test';

// Public-page smoke tests: no login, database connection, or migration required.
test('public responses include security headers', async ({ request }) => {
  for (const path of ['/', '/login']) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(response.headers()['x-content-type-options']).toBe('nosniff');
    expect(response.headers()['x-frame-options']).toBe('DENY');
    expect(response.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(response.headers()['permissions-policy']).toBe('camera=(), microphone=(), geolocation=()');
  }
});

test('landing page renders', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: /Pahami ke mana uangmu pergi/ })).toBeVisible();
});

test('login page renders its form', async ({ page }) => {
  const response = await page.goto('/login');
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: /Smart Finance/ })).toBeVisible();
  await expect(page.getByPlaceholder('Enter your email or username')).toBeVisible();
  await expect(page.getByLabel(/^Password(?:\s*\*)?$/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible();
});
