import { expect, test, type Page } from '@playwright/test';

// Debts page shell regression (DBT-12-01). Every /api/** request is fulfilled by a
// read-only local fake that returns empty lists: no login, real user, live database
// or third-party request. Mutations never reach the network.
test.use({ serviceWorkers: 'block', timezoneId: 'UTC', viewport: { width: 1600, height: 1000 } });

interface FakeApi {
  requests: { method: string; path: string }[];
  errors: string[];
}

async function mockApi(page: Page): Promise<FakeApi> {
  const api: FakeApi = { requests: [], errors: [] };
  page.on('pageerror', error => api.errors.push(error.message));
  await page.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    api.requests.push({ method: request.method(), path: url.pathname });
    const data = url.pathname === '/api/v1/auth/me'
      ? { user: { id: 'debts-fixture', email: 'debts@example.invalid', username: 'debtsfixture', full_name: 'Debts Fixture', timezone: 'UTC', has_ai_access: false } }
      : url.pathname === '/api/v1/user/settings'
        ? { locale: 'en-US' }
        : [];
    // Unknown endpoints stay fulfilled so no request escapes to the network.
    await route.fulfill({ status: 200, json: { success: true, data, meta: { page: 1, limit: 50, total: 0, totalPages: 1 } } });
  });
  return api;
}

async function blockExternalRequests(page: Page) {
  await page.route(url => url.hostname !== '127.0.0.1', route => route.abort());
}

function expectReadOnly(api: FakeApi) {
  expect(api.requests.some(request => request.method === 'GET' && request.path === '/api/v1/debts')).toBe(true);
  expect(api.requests.filter(request => request.method !== 'GET')).toEqual([]);
  expect(api.errors).toEqual([]);
}

// Optional baseline/final captures stay in ignored cache, not in the commit.
async function capture(page: Page, scene: string) {
  const phase = process.env['DEBTS_CAPTURE'];
  if (!phase) return;
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const target = scene === 'shell-mobile' ? page.locator('.offcanvas.show') : page;
  await target.screenshot({ path: `node_modules/.cache/debts-${scene}-${phase}.png`, animations: 'disabled', caret: 'hide' });
}

test('debts shell renders empty tabs read-only and switches Credit and Debit on desktop', async ({ page }) => {
  const api = await mockApi(page);
  await blockExternalRequests(page);
  await page.goto('/debts');
  const sidebar = page.locator('.desktop-filter-sidebar');
  const tabs = page.locator('.debt-type-tabs');
  const header = page.locator('.debt-list-header');
  await expect(sidebar).toBeVisible();
  await expect(sidebar.getByPlaceholder('Find counterparty...')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Toggle Filters', exact: true })).toBeHidden();
  await expect(page.getByText('No credits found', { exact: true })).toBeVisible();
  await expect(page.getByText('No debits found', { exact: true })).toBeHidden();
  await expect(header).toContainText('0 records');
  await expect(header).toContainText('Total: Rp 0');
  await tabs.getByText('Debit', { exact: true }).click();
  await expect(page.getByText('No debits found', { exact: true })).toBeVisible();
  await expect(page.getByText('No credits found', { exact: true })).toBeHidden();
  await capture(page, 'shell-desktop');
  expectReadOnly(api);
});

test('mobile debts shell opens and closes the filter offcanvas without mutations', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const api = await mockApi(page);
  await blockExternalRequests(page);
  await page.goto('/debts');
  await expect(page.locator('.desktop-filter-sidebar')).toBeHidden();
  await expect(page.locator('.page-mobile-title')).toHaveText('Debts');
  await expect(page.getByText('No credits found', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Toggle Filters', exact: true }).click();
  const offcanvas = page.locator('.offcanvas.show');
  await expect(offcanvas).toBeVisible();
  await expect(offcanvas.getByPlaceholder('Find counterparty...')).toBeVisible();
  await capture(page, 'shell-mobile');
  await offcanvas.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.locator('.offcanvas.show')).toHaveCount(0);
  expectReadOnly(api);
});
