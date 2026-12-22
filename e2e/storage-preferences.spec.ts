import { expect, test, type Page } from '@playwright/test';

// UI-only regression: all APIs are intercepted, with no login or database writes.
test.use({ serviceWorkers: 'block', timezoneId: 'UTC', viewport: { width: 1600, height: 1000 } });

async function mockApi(page: Page) {
  const requests: URL[] = [];
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    requests.push(url);
    let data: unknown = [];
    if (url.pathname === '/api/v1/auth/me') {
      data = { user: { id: 'storage-fixture', email: 'storage@example.invalid', username: 'storage', full_name: 'Storage Fixture', timezone: 'UTC', has_ai_access: false } };
    } else if (url.pathname === '/api/v1/accounts') {
      data = [{ id: 'cash', name: 'Fixture Cash', account_type: 'cash', icon: 'FaWallet', color: '#2563eb', initial_balance: 100, current_balance: 100, is_active: true, is_included_in_total: true, order: 0, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' }];
    } else if (url.pathname === '/api/v1/user/settings') {
      data = { locale: 'en-US' };
    } else if (url.pathname === '/api/v1/analytics/expenses-by-category') {
      data = { expenses: [] };
    } else if (url.pathname === '/api/v1/analytics/trends') {
      data = { labels: [], datasets: [] };
    } else if (url.pathname === '/api/v1/analytics/income-vs-expenses') {
      data = { data: [] };
    }
    // Unknown APIs also terminate here; never fall through to a real server.
    await route.fulfill({ status: 200, json: { success: true, data, meta: { page: 1, limit: 50, total: 0, totalPages: 0 } } });
  });
  return requests;
}

async function seedStorage(page: Page, entries: Record<string, string>) {
  await page.addInitScript(values => {
    // Do not reset the user's changed preference on reload.
    for (const [key, value] of Object.entries(values)) {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    }
  }, entries);
}

test('dashboard restores widget order, visibility and filters, then persists UI changes across reload', async ({ page }) => {
  const order = ['budgetStatus', 'recentTransactions', 'incomeVsExpenses', 'expensesByCategory', 'balanceTrend', 'netWorth'];
  await seedStorage(page, {
    'dashboard-widget-order': JSON.stringify(order),
    'dashboard-widget-visibility': JSON.stringify({ netWorth: true, balanceTrend: false, expensesByCategory: false, incomeVsExpenses: false, recentTransactions: true, budgetStatus: false }),
    'dashboard-filters': JSON.stringify({ selectedAccounts: [], selectedCategories: [], selectedLabelIds: ['label-1'], excludedLabelIds: [], draftOption: 'only' }),
  });
  const requests = await mockApi(page);
  await page.goto('/dashboard');
  const widgetHeaders = page.locator('.dashboard-controls__widgets .card-header .fw-bold');
  await expect(widgetHeaders).toHaveText(['Recent Transactions', 'Net Worth']);
  await expect(page.locator('#dashboard-filter-chip')).toContainText('2');
  await expect.poll(() => requests.some(url => url.pathname === '/api/v1/transactions' && url.searchParams.get('draft_option') === 'only' && url.searchParams.get('label_ids') === 'label-1')).toBe(true);

  await page.locator('.dashboard-controls__actions .dropdown-toggle').click();
  await page.getByLabel('Balance Trend', { exact: true }).check();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('dashboard-widget-visibility') ?? '{}').balanceTrend)).toBe(true);
  await page.locator('.dashboard-controls__actions .dropdown-toggle').click();
  await page.getByTitle('Exclude draft transactions', { exact: true }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('dashboard-filters') ?? '{}').draftOption)).toBe('exclude');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('dashboard-include-draft'))).toBe('false');

  await page.reload();
  await expect(widgetHeaders).toHaveText(['Recent Transactions', 'Balance Trend', 'Net Worth']);
  await expect(page.getByTitle('Include draft transactions', { exact: true })).toBeVisible();
  await expect(page.locator('#dashboard-filter-chip')).toContainText('1');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('dashboard-widget-order') ?? '[]'))).toEqual(order);
});

test('accounts restores the legacy draft preference and persists a change across reload', async ({ page }) => {
  await seedStorage(page, { 'dashboard-include-draft': 'true' });
  const requests = await mockApi(page);
  await page.goto('/accounts');
  await expect(page.getByTitle('Exclude draft transactions', { exact: true })).toBeVisible();
  await expect.poll(() => requests.some(url => url.pathname === '/api/v1/accounts' && url.searchParams.get('include_draft') === 'true')).toBe(true);
  await page.getByTitle('Exclude draft transactions', { exact: true }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('dashboard-include-draft'))).toBe('false');
  await expect.poll(() => requests.some(url => url.pathname === '/api/v1/accounts' && url.searchParams.get('include_draft') === 'false')).toBe(true);
  await page.reload();
  await expect(page.getByTitle('Include draft transactions', { exact: true })).toBeVisible();
  await expect(page.getByText('Fixture Cash', { exact: true })).toBeVisible();
});
