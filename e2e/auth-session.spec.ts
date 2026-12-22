import { expect, test } from '@playwright/test';
import { Client } from 'pg';
import { hash } from 'bcryptjs';
import { randomUUID } from 'node:crypto';

// Opt-in real browser + database flow. Never uses existing users or credentials.
test.describe('cookie session with the authorized local database', () => {
  test.skip(process.env['AUTH_DATABASE_TESTS'] !== '1', 'Requires explicit local database test opt-in');
  const id = randomUUID();
  const email = `browser-auth-${id}@example.invalid`;
  const password = 'BrowserAuthTest123!';
  let db: Client;

  test.beforeAll(async () => {
    const url = new URL(process.env['DATABASE_URL'] ?? '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || url.port !== '5432' || url.pathname !== '/finance_app') {
      throw new Error('Browser auth tests require the authorized local finance_app database');
    }
    db = new Client({ connectionString: url.toString() });
    await db.connect();
    await db.query('INSERT INTO "User" (id,email,username,password_hash,full_name,updated_at) VALUES ($1,$2,$3,$4,$5,NOW())',
      [id, email, `browser_${id.replace(/-/g, '').slice(0, 10)}`, await hash(password, 10), 'Auth Browser Fixture']);
  });

  test.afterAll(async () => {
    if (!db) return;
    try {
      // Cascade removes only this fixture's refresh sessions.
      await db.query('DELETE FROM "User" WHERE id=$1', [id]);
    } finally {
      await db.end();
    }
  });

  test('login, reload, access-cookie recovery and logout use HttpOnly cookies', async ({ page, context }) => {
    test.setTimeout(90_000);
    await page.goto('/login');
    await page.getByPlaceholder('Enter your email or username').fill(email);
    await page.getByLabel(/^Password(?:\s*\*)?$/).fill(password);
    const loginResponse = page.waitForResponse(response => response.url().endsWith('/api/v1/auth/login') && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    const response = await loginResponse;
    expect(response.status()).toBe(200);
    expect(JSON.stringify(await response.json())).not.toMatch(/access_token|refresh_token/);
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.locator('.app-header__profile-name')).toHaveText('Auth Browser Fixture');

    const cookies = await context.cookies();
    expect(cookies.find(cookie => cookie.name === 'budgetmate_access')).toMatchObject({ httpOnly: true, path: '/', sameSite: 'Lax' });
    const refresh = cookies.find(cookie => cookie.name === 'budgetmate_refresh');
    expect(refresh).toMatchObject({ httpOnly: true, path: '/api/v1/auth', sameSite: 'Lax' });
    expect(await page.evaluate(() => ['finance-app-auth-token', 'finance-app-refresh-token', 'finance-app-user-data'].map(key => localStorage.getItem(key)))).toEqual([null, null, null]);
    expect(await page.evaluate(() => document.cookie)).not.toMatch(/budgetmate_access|budgetmate_refresh/);

    await page.reload();
    await expect(page.locator('.app-header__profile-name')).toHaveText('Auth Browser Fixture');

    // Emulate an expired access cookie without reading tokens in application JS.
    await context.clearCookies({ name: 'budgetmate_access' });
    const recovered = page.waitForResponse(result => result.url().endsWith('/api/v1/auth/refresh') && result.request().method() === 'POST');
    await page.reload();
    expect((await recovered).status()).toBe(200);
    await expect(page.locator('.app-header__profile-name')).toHaveText('Auth Browser Fixture');
    const rotated = (await context.cookies()).find(cookie => cookie.name === 'budgetmate_refresh');
    expect(rotated?.value).not.toBe(refresh?.value);

    await page.locator('.app-header__profile').click();
    const logout = page.waitForResponse(result => result.url().endsWith('/api/v1/auth/logout') && result.request().method() === 'POST');
    await page.getByText('Log out', { exact: true }).click();
    expect((await logout).status()).toBe(200);
    await expect(page).toHaveURL(/\/login/);
    expect((await context.cookies()).filter(cookie => cookie.name.startsWith('budgetmate_'))).toEqual([]);
    const remaining = await db.query('SELECT COUNT(*)::int AS count FROM "RefreshSession" WHERE user_id=$1 AND revoked_at IS NULL', [id]);
    expect(remaining.rows[0].count).toBe(0);
  });
});
