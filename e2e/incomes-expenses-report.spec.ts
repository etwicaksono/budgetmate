import { expect, test, type Locator, type Page } from '@playwright/test';
import type { CategoryReport, IncomeExpenseReport } from '../src/services/analyticsService';

// UI regression only: every /api request is intercepted. No login, real user,
// database write, migration, or production service is used by these tests.
test.use({ serviceWorkers: 'block', timezoneId: 'UTC' });

const category = (id: string, name: string, amounts: number[], children?: CategoryReport[]): CategoryReport => ({
  id, name, icon: 'FaWallet', color: '#2563eb', amounts,
  ...(children ? { hasSubItems: true, subItems: children } : {}),
});

function fixture(periods: number): IncomeExpenseReport {
  const values = (amounts: number[]) => amounts.slice(0, periods);
  return {
    monthNames: ['January 2026', 'December 2025', 'November 2025', 'October 2025', 'September 2025', 'August 2025'].slice(0, periods),
    incomeCategories: [
      category('earnings', 'Earnings', values([100.25, -50, 10, 0, 30, 20]), [
        category('salary', 'Salary', values([80, -40, 8, 0, 25, 15])),
        category('freelance', 'Side job', values([20.25, -10, 2, 0, 5, 5])),
      ]),
      category('bonus', 'Bonus', values([50, 0, 0, 0, 0, 0])),
    ],
    expenseCategories: [
      category('essentials', 'Essentials', values([120.5, -30, 20, 10, 40, 30]), [
        category('groceries', 'Groceries', values([120.5, -30, 20, 10, 40, 30])),
      ]),
      ...Array.from({ length: 18 }, (_, index) => category(`expense-${index}`, `Expense ${String(index).padStart(2, '0')}`, values([1, 0, 1, 0, 1, 0]))),
    ],
    totalIncomes: values([150.25, -50, 10, 0, 30, 20]),
    totalExpenses: values([138.5, -30, 38, 10, 58, 30]),
  };
}

async function mockApi(page: Page, withAnalyticsShell = false) {
  const reportRequests: URL[] = [];
  const transactionRequests: URL[] = [];
  const errors: string[] = [];
  const requests: { url: URL; method: string }[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    requests.push({ url, method: route.request().method() });
    let data: unknown = [];
    if (url.pathname === '/api/v1/auth/me') {
      data = { user: { id: 'report-ui-fixture', email: 'report@example.invalid', username: 'report', full_name: 'Report UI Fixture', timezone: 'UTC', has_ai_access: false } };
    } else if (url.pathname === '/api/v1/analytics/income-expense-report') {
      reportRequests.push(url);
      data = fixture(Number(url.searchParams.get('periods') ?? 2));
    } else if (withAnalyticsShell && url.pathname === '/api/v1/analytics/balance-trend') {
      data = { periodLabel: 'THIS MONTH', totalBalance: 0, percentChange: 0, chartData: [], accounts: [] };
    } else if (url.pathname === '/api/v1/transactions') {
      transactionRequests.push(url);
    } else if (url.pathname === '/api/v1/user/settings') {
      data = { locale: 'en-US' };
    } else if (!['/api/v1/accounts', '/api/v1/categories', '/api/v1/labels', '/api/v1/saved-filters'].includes(url.pathname)) {
      // Unknown APIs must not fall through to the real server/database.
      await route.fulfill({ status: 200, json: { success: true, data: [] } });
      return;
    }
    await route.fulfill({ status: 200, json: { success: true, data, meta: { page: 1, limit: 50, total: 0, totalPages: 0 } } });
  });
  return { reportRequests, transactionRequests, errors, requests };
}

async function captureAnalytics(target: Locator, scene: string) {
  const phase = process.env['ANALYTICS_CAPTURE'];
  if (!phase) return;
  await target.page().evaluate(() => document.fonts.ready.then(() => undefined));
  await target.screenshot({ path: `node_modules/.cache/analytics-${scene}-${phase}.png`, animations: 'disabled', caret: 'hide' });
}

for (const [layout, width, height] of [['desktop', 1600, 1000], ['mobile', 390, 844]] as const) {
  test(`analytics preserves invalid-tab fallback, drafts, sidebar and tab navigation on ${layout}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.clock.setFixedTime(new Date('2026-12-21T12:00:00Z'));
    const result = await mockApi(page, true);
    await page.route('**/*', route => {
      const { hostname } = new URL(route.request().url());
      return hostname === '127.0.0.1' || hostname === 'localhost' ? route.fallback() : route.abort();
    });
    await page.goto('/analytics?tab=invalid-fixture&fixture=keep');
    const report = page.locator('.incomes-expenses-report');
    await expect(report).toBeVisible();
    await expect.poll(() => result.reportRequests.at(-1)?.searchParams.get('draft_option')).toBe('exclude');
    await expect.poll(() => result.reportRequests.at(-1)?.searchParams.get('period_type')).toBe('month');
    await expect.poll(() => result.reportRequests.at(-1)?.searchParams.get('periods')).toBe('2');
    const initialQuery = result.reportRequests.at(-1)?.searchParams;
    expect(initialQuery?.get('end_date')).toMatch(/23:59:59\.999Z$/);
    expect(initialQuery?.has('account_ids')).toBe(false);
    await captureAnalytics(report, `${layout}-report`);
    if (layout === 'mobile') await page.getByRole('button', { name: 'Toggle Filters', exact: true }).click();
    const panel = layout === 'desktop' ? page.locator('.analytics-filter-slide-panel .desktop-filter-sidebar') : page.locator('.offcanvas .desktop-filter-sidebar');
    await expect(panel).toBeVisible();
    await panel.getByRole('button', { name: 'Exclude drafts', exact: true }).click();
    await panel.getByRole('button', { name: 'Only drafts', exact: true }).click();
    await expect.poll(() => result.reportRequests.at(-1)?.searchParams.get('draft_option')).toBe('only');
    await captureAnalytics(panel, `${layout}-filters`);
    await panel.getByRole('button', { name: 'Reset all filters', exact: true }).click();
    await expect.poll(() => result.reportRequests.at(-1)?.searchParams.get('draft_option')).toBe('exclude');
    if (layout === 'desktop') {
      await panel.getByRole('button', { name: 'Hide filters sidebar', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Show filters sidebar', exact: true })).toBeVisible();
      await expect(panel).toBeHidden();
      await page.getByRole('button', { name: 'Show filters sidebar', exact: true }).click();
      await expect(panel).toBeVisible();
    } else {
      await page.locator('.offcanvas').getByRole('button', { name: 'Show Result', exact: true }).click();
      await expect(page.locator('.offcanvas')).toHaveCount(0);
    }
    const chooseTab = async (label: string) => {
      if (layout === 'desktop') await page.locator('.analytics-tabs .nav-link').filter({ hasText: label }).click();
      else {
        await page.locator('#mobile-analytics-tabs-dropdown').click();
        await page.locator('.analytics-mobile-report .dropdown-item').filter({ hasText: label }).click();
      }
    };
    await chooseTab('Balance Trend');
    await expect(page).toHaveURL(/tab=balance-trend/);
    expect(new URL(page.url()).searchParams.get('fixture')).toBe('keep');
    const balance = page.locator('.balance-trend-report');
    await expect(balance).toBeVisible();
    await expect(report).toHaveCount(0);
    await expect.poll(() => result.requests.filter(request => request.url.pathname === '/api/v1/analytics/balance-trend').length).toBeGreaterThan(0);
    await captureAnalytics(balance, `${layout}-balance`);
    await chooseTab('Incomes & Expenses Report');
    await expect(page).toHaveURL(/tab=income-expense/);
    await expect(report).toBeVisible();
    await expect(balance).toHaveCount(0);
    await expect.poll(() => result.reportRequests.at(-1)?.searchParams.get('draft_option')).toBe('exclude');
    expect(result.errors).toEqual([]);
    expect(result.requests.filter(request => request.method !== 'GET')).toEqual([]);
  });
}

async function openReport(page: Page) {
  await page.goto('/analytics');
  await expect(page.locator('.incomes-expenses-report')).toBeVisible();
}

test('desktop preserves expand, settings, averages, signed percentages and modal queries', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  const { reportRequests, transactionRequests } = await mockApi(page);
  await openReport(page);
  const report = page.locator('.incomes-expenses-report');
  const table = report.locator('table');
  await expect(table.getByText('Salary', { exact: true })).toHaveCount(0);
  await report.getByRole('button', { name: 'Expand All', exact: true }).click();
  await expect(table.getByText('Salary', { exact: true })).toBeVisible();
  await report.getByRole('button', { name: 'Report settings', exact: true }).click();
  await report.getByLabel('Show percentage difference', { exact: true }).check();
  await report.getByLabel('Show average column', { exact: true }).check();
  await expect(table.getByRole('columnheader', { name: 'Average', exact: true })).toBeVisible();
  await expect(table.getByText('(-300.5%)', { exact: true })).toBeVisible();
  await report.getByRole('button', { name: 'Report settings', exact: true }).click();
  const earnings = table.getByRole('row').filter({ has: page.getByText('Earnings', { exact: true }) });
  await earnings.getByRole('img', { name: 'View transactions', exact: true }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect.poll(() => transactionRequests.length).toBeGreaterThan(0);
  expect(transactionRequests[0]?.searchParams.get('category_ids')).toBe('earnings,salary,freelance');
  expect(transactionRequests[0]?.searchParams.get('start_date')).toBeTruthy();
  expect(transactionRequests[0]?.searchParams.get('end_date')).toMatch(/23:59:59\.999Z$/);
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  await report.getByRole('button', { name: 'Collapse All', exact: true }).click();
  await expect(table.getByText('Salary', { exact: true })).toHaveCount(0);
  expect(reportRequests.length).toBeGreaterThan(0);
  await report.screenshot({ path: `node_modules/.cache/incomes-expenses-desktop-${process.env['REPORT_CAPTURE'] ?? 'current'}.png` });
});

test('desktop preserves sticky fit, horizontal overflow and silent refresh without remount', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const { reportRequests } = await mockApi(page);
  await openReport(page);
  const report = page.locator('.incomes-expenses-report');
  const wrapper = report.locator('.table-sticky-scroll');
  const table = report.locator('table');
  await expect(wrapper).toHaveAttribute('data-h-fit', '');
  expect(await table.locator('thead th').first().evaluate(el => getComputedStyle(el).position)).toBe('sticky');
  await page.evaluate(() => window.scrollTo({ top: 400, behavior: 'instant' }));
  await expect.poll(() => table.locator('thead th').first().evaluate(el => el.getBoundingClientRect().top)).toBeLessThan(150);
  expect(await table.locator('thead th').first().evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await table.evaluate(el => el.setAttribute('data-regression-instance', 'original'));
  const requestsBefore = reportRequests.length;
  await page.evaluate(() => window.dispatchEvent(new Event('transaction-updated')));
  await expect.poll(() => reportRequests.length).toBeGreaterThan(requestsBefore);
  await expect(table).toHaveAttribute('data-regression-instance', 'original');
  await expect(page.getByText('Loading report...', { exact: true })).toHaveCount(0);
  await report.getByRole('button', { name: 'Report settings', exact: true }).click();
  await report.getByRole('slider').fill('6');
  await expect(table.locator('thead th')).toHaveCount(7);
  await report.getByRole('button', { name: 'Report settings', exact: true }).click();
  await page.setViewportSize({ width: 800, height: 900 });
  await expect(wrapper).not.toHaveAttribute('data-h-fit', '');
  expect(await wrapper.evaluate(el => getComputedStyle(el).overflowX)).toBe('auto');
  expect(await wrapper.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
});

test('mobile preserves list, comparison independent of settings, expand and search', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page);
  await openReport(page);
  const report = page.locator('.incomes-expenses-report');
  await expect(report.locator('table')).toBeHidden();
  await expect(report.getByRole('button', { name: 'Report settings', exact: true })).toBeHidden();
  await expect(report.getByText('Income Breakdown', { exact: true })).toBeVisible();
  await expect(report.getByText('+100%', { exact: false }).first()).toBeVisible();
  await report.getByRole('button', { name: 'Expand All', exact: true }).click();
  await expect(report.locator('.mobile-cat-row').getByText('Salary', { exact: true })).toBeVisible();
  await report.screenshot({ path: `node_modules/.cache/incomes-expenses-mobile-${process.env['REPORT_CAPTURE'] ?? 'current'}.png` });
  await report.getByPlaceholder('Search...', { exact: true }).fill('Side job');
  await expect(report.locator('.mobile-cat-row').getByText('Salary', { exact: true })).toHaveCount(0);
  await expect(report.locator('.mobile-cat-row').getByText('Side job', { exact: true })).toBeVisible();
});

test('sort changes reorder parent and expanded child rows in both views', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await mockApi(page);
  await openReport(page);
  const report = page.locator('.incomes-expenses-report');
  const table = report.locator('table');
  await report.getByRole('button', { name: 'Expand All', exact: true }).click();
  await report.getByRole('button', { name: 'Sort By', exact: true }).click();
  await report.getByText('Name DESC', { exact: true }).click();
  await expect(table.locator('tr.child-row td:first-child')).toHaveText(['Side job', 'Salary', 'Groceries']);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(report.locator('.mobile-cat-row').first()).toContainText('Earnings');
  await expect(report.locator('.mobile-cat-row').nth(1)).toContainText('Side job');
  await report.getByRole('button', { name: 'Sort By', exact: true }).click();
  await report.getByText('Amount ASC', { exact: true }).click();
  await expect(report.locator('.mobile-cat-row').first()).toContainText('Bonus');
  await expect(report.locator('.mobile-cat-row').nth(2)).toContainText('Side job');
  await expect(report.locator('.mobile-cat-row').nth(3)).toContainText('Salary');
});

test('initial loading is visible and failed silent refresh retains the existing report', async ({ page }) => {
  await mockApi(page);
  let releaseReport!: () => void;
  const reportReady = new Promise<void>(resolve => { releaseReport = resolve; });
  const reportUrl = '**/api/v1/analytics/income-expense-report?**';
  await page.route(reportUrl, async route => {
    await reportReady;
    await route.fulfill({ status: 200, json: { success: true, data: fixture(2) } });
  });
  await page.goto('/analytics');
  try {
    await expect(page.getByText('Loading report...', { exact: true })).toBeVisible();
    await expect(page.locator('.incomes-expenses-report table')).toHaveCount(0);
  } finally {
    releaseReport();
  }
  const table = page.locator('.incomes-expenses-report table');
  await expect(table).toBeVisible();
  await table.evaluate(el => el.setAttribute('data-regression-instance', 'original'));
  await page.unroute(reportUrl);
  await page.route(reportUrl, route => route.fulfill({ status: 500, json: { success: false, error: { code: 'REPORT_TEST_ERROR', message: 'Report unavailable' } } }));
  const refreshResponse = page.waitForResponse(response => response.url().includes('/analytics/income-expense-report') && response.status() === 500);
  await page.evaluate(() => window.dispatchEvent(new Event('transaction-updated')));
  await refreshResponse;
  await expect(table).toHaveAttribute('data-regression-instance', 'original');
  await expect(table.getByText('Earnings', { exact: true })).toBeVisible();
  await expect(page.getByText('Loading report...', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('alert').filter({ hasText: 'Request failed' })).toHaveCount(0);
});

test('report error stays visible without rendering a table', async ({ page }) => {
  await mockApi(page);
  await page.route('**/api/v1/analytics/income-expense-report?**', route => route.fulfill({ status: 500, json: { success: false, error: { code: 'REPORT_TEST_ERROR', message: 'Report unavailable' } } }));
  await page.goto('/analytics');
  await expect(page.getByRole('alert').filter({ hasText: 'Request failed with status code 500' })).toBeVisible();
  await expect(page.locator('.incomes-expenses-report table')).toHaveCount(0);
});
