import { expect, test, type Locator, type Page } from '@playwright/test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FaGift, FaMoneyBillWave, FaPizzaSlice, FaUniversity, FaWallet } from 'react-icons/fa';
import type { IconType } from 'react-icons';

// UI-only regression. Every API request, including unknown paths, is fulfilled
// locally; no login, real credentials, database writes or mutation are needed.
test.use({ serviceWorkers: 'block', timezoneId: 'UTC', viewport: { width: 1600, height: 1000 } });

const timestamp = '2026-12-21T12:00:00Z';
const accounts = [
  { id: 'icon-unknown', name: 'Unknown icon account', icon: 'FaDoesNotExist' },
  { id: 'icon-cash', name: 'Cash icon account', icon: 'FaMoneyBillWave' },
  { id: 'icon-custom', name: 'Custom icon account', icon: 'FaPizzaSlice' },
].map((account, order) => ({ ...account, account_type: 'cash', color: '#2563eb', initial_balance: 100, current_balance: 100, is_active: true, is_included_in_total: true, order, created_at: timestamp, updated_at: timestamp }));
const categories = [
  { id: 'category-unknown', name: 'Unknown icon category', icon: 'FaDoesNotExist', parent_id: null },
  { id: 'category-custom', name: 'Custom icon category', icon: 'FaPizzaSlice', parent_id: 'category-unknown' },
].map(category => ({ ...category, type: 'expense', nature: 'NEED', color: '#2563eb', is_active: true, created_at: timestamp, updated_at: timestamp }));
const transactions = categories.map((category, index) => ({
  id: `transaction-${index}`, date: timestamp, account_id: 'icon-unknown', account: accounts[0], category_id: category.id, category, amount: -10, type: 'expense', description: index === 0 ? 'Unknown icon transaction' : 'Valid icon transaction', labels: [], is_draft: false, created_at: timestamp, updated_at: timestamp,
}));

const labels = [
  { id: 'label-alpha', name: 'Alpha label', color: '#3498db' },
  { id: 'label-beta', name: 'Beta label', color: '#2ecc71' },
  { id: 'label-gamma', name: 'Gamma label', color: '#9b59b6' },
].map(label => ({ ...label, user_id: 'icon-fixture', created_at: timestamp, updated_at: timestamp }));

const budgetFixtures = [{
  id: 'budget-fixture', category_id: 'category-custom', basic_monthly_amount: 120, extend_monthly_amount: 30,
  basic_annual_amount: 1440, extend_annual_amount: 360, spent_monthly: 40, spent_annual: 400,
  created_at: timestamp, updated_at: timestamp,
}];

async function mockApi(page: Page, withLabels = false, withArchived = false, withBudgets = false) {
  const errors: string[] = [];
  const requests: { url: URL; method: string }[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    requests.push({ url, method: route.request().method() });
    let data: unknown = [];
    if (url.pathname === '/api/v1/auth/me') {
      data = { user: { id: 'icon-fixture', email: 'icon@example.invalid', username: 'icon', full_name: 'Icon Fixture', timezone: 'UTC', has_ai_access: false } };
    } else if (url.pathname === '/api/v1/accounts') {
      data = withArchived ? [...accounts, { ...accounts[1], id: 'archived-fixture', name: 'Archived fixture account', is_active: false, order: 3 }] : accounts;
    } else if (url.pathname.startsWith('/api/v1/accounts/')) {
      data = accounts.find(account => url.pathname === `/api/v1/accounts/${account.id}`) ?? [];
    } else if (url.pathname === '/api/v1/categories') {
      data = withBudgets ? [...categories, { ...categories[0], id: 'category-zero', name: 'Zero budget category' }] : categories;
    } else if (withBudgets && url.pathname === '/api/v1/budgets') {
      data = budgetFixtures;
    } else if (withBudgets && url.pathname.startsWith('/api/v1/budgets/')) {
      data = budgetFixtures.find(budget => url.pathname === `/api/v1/budgets/${budget.category_id}`) ?? null;
    } else if (url.pathname === '/api/v1/labels') {
      data = withLabels ? labels : [];
    } else if (url.pathname === '/api/v1/transactions') {
      data = transactions;
    } else if (url.pathname === '/api/v1/user/settings') {
      data = { locale: 'en-US' };
    } else if (url.pathname === '/api/v1/analytics/expenses-by-category') {
      data = { expenses: [] };
    } else if (url.pathname === '/api/v1/analytics/trends') {
      data = { labels: [], datasets: [] };
    } else if (url.pathname === '/api/v1/analytics/income-vs-expenses') {
      data = { data: [] };
    }
    const total = Array.isArray(data) ? data.length : 0;
    await route.fulfill({ status: 200, json: { success: true, data, meta: { page: 1, limit: 50, total, totalPages: total ? 1 : 0 } } });
  });
  return { errors, requests };
}

// Compare the rendered SVG geometry with the actual react-icons components,
// not with the shared resolver under test (which could share the same mistake).
async function expectIcon(svg: Locator, icon: IconType) {
  const expected = [...renderToStaticMarkup(createElement(icon)).matchAll(/<path[^>]*\sd="([^"]*)"/g)].map(match => match[1] ?? '');
  expect(expected.length).toBeGreaterThan(0);
  await expect(svg).toBeVisible();
  await expect.poll(() => svg.locator('path').evaluateAll(paths => paths.map(path => path.getAttribute('d')))).toEqual(expected);
}

function expectReadOnly(result: Awaited<ReturnType<typeof mockApi>>) {
  expect(result.errors).toEqual([]);
  expect(result.requests.filter(request => request.method !== 'GET')).toEqual([]);
}

test('budget list and table keep Gift fallback for unknown category icons', async ({ page }) => {
  const result = await mockApi(page);
  await page.goto('/budgets');
  const category = page.locator('.d-none.d-md-flex').filter({ has: page.getByTitle('Unknown icon category', { exact: true }) }).last();
  await expectIcon(category.locator('svg[height="14"]').first(), FaGift);
  await page.getByRole('button', { name: 'Edit in table mode', exact: true }).click();
  const row = page.getByRole('row').filter({ has: page.getByTitle('Unknown icon category', { exact: true }) });
  await expectIcon(row.locator('svg[height="10"]'), FaGift);
  expectReadOnly(result);
});

for (const [layout, width, height] of [['desktop', 1600, 1000], ['mobile', 390, 844]] as const) {
  test(`budgets preserve grouped/flat search, sorting, filters and configuration cancel on ${layout}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.clock.setFixedTime(new Date(timestamp));
    const result = await mockApi(page, false, false, true);
    await page.route('**/*', route => {
      const { hostname } = new URL(route.request().url());
      return hostname === '127.0.0.1' || hostname === 'localhost' ? route.fallback() : route.abort();
    });
    const capture = async (target: Locator, name: string) => {
      const phase = process.env['BUDGETS_CAPTURE'];
      if (!phase) return;
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await target.screenshot({ path: `node_modules/.cache/budgets-${layout}-${name}-${phase}.png`, animations: 'disabled', caret: 'hide' });
    };
    await page.goto('/budgets');
    const content = page.locator('.budgets-content');
    const rowClass = layout === 'desktop' ? '.d-none.d-md-flex' : '.d-md-none';
    const rows = content.locator(`.categories-list > .list-group > .list-group-item > ${rowClass}`);
    const names = rows.locator('span.text-truncate[title]');
    const budgetQuery = () => result.requests.filter(request => request.url.pathname === '/api/v1/budgets').at(-1)?.url.searchParams;
    await expect(names).toHaveText(['Unknown icon category', 'Zero budget category']);
    await expect.poll(() => budgetQuery()?.get('month')).toBe('12');
    await expect.poll(() => budgetQuery()?.get('year')).toBe('2026');
    await expect.poll(() => budgetQuery()?.get('drafts')).toBe('exclude');
    await expect(rows.first().getByText('26.7%', { exact: true })).toBeVisible();
    const amountLayout = layout === 'desktop' ? '.d-none.d-md-block' : '.d-md-none';
    await expect(rows.last().locator(amountLayout).getByText('No budget set', { exact: true }).first()).toBeVisible();
    await capture(content, 'list');
    const toolbarChoice = async (name: string, trigger?: string) => {
      if (layout === 'mobile') await content.getByRole('button', { name: 'Budget options', exact: true }).click();
      else if (trigger) await content.getByRole('button', { name: trigger, exact: true }).click();
      await content.getByRole('button', { name, exact: true }).click();
    };
    await toolbarChoice('Expand All');
    await expect(content.locator(`.category-children ${rowClass}`).getByTitle('Custom icon category', { exact: true })).toBeVisible();
    await toolbarChoice('Collapse All');
    await expect(content.locator('.category-children')).toHaveCount(0);
    const search = content.getByPlaceholder('Search categories...', { exact: true });
    await search.fill('missing fixture');
    await expect(content.getByRole('heading', { name: 'No Categories Found', exact: true })).toBeVisible();
    await search.fill('CUSTOM');
    await expect(names).toHaveText(['Unknown icon category']);
    await search.fill(' CUSTOM ');
    await expect(content.getByRole('heading', { name: 'No Categories Found', exact: true })).toBeVisible();
    await search.fill('');
    await toolbarChoice('Flat View', 'Grouped View');
    await expect(names).toHaveText(['Unknown icon category', 'Custom icon category', 'Zero budget category']);
    await toolbarChoice('Alphabetical DESC', 'Sort By');
    await expect(names).toHaveText(['Zero budget category', 'Unknown icon category', 'Custom icon category']);
    await toolbarChoice('Alphabetical ASC', 'Sort By');
    await page.mouse.move(0, 0);
    await capture(content, 'flat');
    const child = rows.filter({ has: page.getByTitle('Custom icon category', { exact: true }) });
    if (layout === 'desktop') await child.hover();
    await child.getByRole('button', { name: 'Edit Custom icon category budget', exact: true }).click();
    const modal = page.locator('.modal');
    await expect(modal.locator('.modal-title')).toHaveText('Configure Budget');
    const amounts = modal.getByPlaceholder('Enter amount', { exact: true });
    await expect(amounts).toHaveCount(4);
    await expect(amounts.nth(0)).toHaveValue('120');
    await expect(amounts.nth(1)).toHaveValue('30');
    await expect(amounts.nth(2)).toHaveValue('1,440');
    await expect(amounts.nth(3)).toHaveValue('360');
    await expect(modal.getByText('Avg: 7', { exact: true })).toBeVisible();
    await expect.poll(() => result.requests.filter(request => request.url.pathname === '/api/v1/transactions').at(-1)?.url.searchParams.get('category_id')).toBe('category-custom');
    await capture(modal.locator('.modal-content'), 'config');
    await modal.getByRole('combobox').selectOption('6');
    await expect(modal.getByText('Avg: 3', { exact: true })).toBeVisible();
    await amounts.nth(2).fill('10');
    await amounts.nth(3).fill('0');
    await expect(modal.getByText('Monthly total exceeds annual total. Please adjust.', { exact: false })).toBeVisible();
    await expect(modal.getByRole('button', { name: 'Save Configuration', exact: true })).toBeDisabled();
    await modal.getByTitle('Auto-fill Annual (12x Monthly)', { exact: true }).click();
    await expect(amounts.nth(2)).toHaveValue('1,440');
    await expect(amounts.nth(3)).toHaveValue('360');
    await expect(modal.getByRole('button', { name: 'Save Configuration', exact: true })).toBeEnabled();
    await amounts.nth(0).fill('999');
    await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(modal).toHaveCount(0);
    if (layout === 'desktop') await child.hover();
    await child.getByRole('button', { name: 'Edit Custom icon category budget', exact: true }).click();
    // The existing mounted modal retains unsaved fields for the same category.
    await expect(amounts.nth(0)).toHaveValue('999');
    await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(modal).toHaveCount(0);
    await toolbarChoice('Grouped View', 'Flat View');
    await expect(names).toHaveText(['Unknown icon category', 'Zero budget category']);
    if (layout === 'desktop') {
      await page.getByRole('button', { name: 'Edit in table mode', exact: true }).click();
      await expect(content.getByRole('grid')).toBeVisible();
      await page.getByRole('button', { name: 'Back to List', exact: true }).click();
      await expect(names).toHaveText(['Unknown icon category', 'Zero budget category']);
    } else {
      await page.getByRole('button', { name: 'Toggle Filters', exact: true }).click();
    }
    const panel = layout === 'desktop' ? page.locator('.d-none.d-lg-block .desktop-filter-sidebar') : page.locator('.offcanvas .desktop-filter-sidebar');
    await panel.getByText('Show Projections', { exact: true }).click();
    await expect(panel.locator('#sidebar-projections-switch')).toBeChecked();
    await panel.getByRole('button', { name: 'Exclude drafts', exact: true }).click();
    await panel.getByRole('button', { name: 'Only drafts', exact: true }).click();
    await expect.poll(() => budgetQuery()?.get('drafts')).toBe('only');
    await capture(panel, 'filters');
    await panel.getByRole('button', { name: 'Reset all filters', exact: true }).click();
    await expect.poll(() => budgetQuery()?.get('drafts')).toBe('exclude');
    // Reset affects filters, not the independent projections display toggle.
    await expect(panel.locator('#sidebar-projections-switch')).toBeChecked();
    if (layout === 'mobile') {
      await page.locator('.offcanvas').getByRole('button', { name: 'Close', exact: true }).click();
      await expect(page.locator('.offcanvas')).toHaveCount(0);
    }
    await expect(content.locator(amountLayout).getByText('Projected Annual Budget', { exact: true })).toBeVisible();
    expectReadOnly(result);
  });
}

test('account list/detail keep fixed allowlist and the form still supports custom icons', async ({ page }) => {
  const result = await mockApi(page);
  await page.goto('/accounts');
  const accountCard = (name: string) => page.locator('.accounts-list__item').filter({ hasText: name });
  await expectIcon(accountCard('Unknown icon account').locator('.accounts-list__icon svg'), FaWallet);
  await expectIcon(accountCard('Cash icon account').locator('.accounts-list__icon svg'), FaMoneyBillWave);
  await expectIcon(accountCard('Custom icon account').locator('.accounts-list__icon svg'), FaWallet);
  await page.goto('/accounts/icon-unknown');
  await expectIcon(page.locator('svg[height="32"]').first(), FaWallet);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const form = page.getByRole('dialog');
  await expectIcon(form.locator('svg[height="32"]'), FaWallet);
  await form.getByTitle('Choose custom icon', { exact: true }).click();
  await page.getByPlaceholder('Search icons... (e.g., wallet, money, bank)', { exact: true }).fill('PizzaSlice');
  await page.getByTitle('FaPizzaSlice', { exact: true }).click();
  await expectIcon(form.locator('svg[height="32"]'), FaPizzaSlice);
  await form.getByRole('button', { name: 'Cancel', exact: true }).click();
  expectReadOnly(result);
});

for (const [layout, width, height] of [['desktop', 1600, 1000], ['mobile', 390, 844]] as const) {
  test(`accounts preserve archived list, add/edit validation, detail tabs and cancel on ${layout}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const result = await mockApi(page, false, true);
    await page.route('**/*', route => {
      const { hostname } = new URL(route.request().url());
      return hostname === '127.0.0.1' || hostname === 'localhost' ? route.fallback() : route.abort();
    });
    const capture = async (target: Locator, name: string) => {
      const phase = process.env['ACCOUNTS_CAPTURE'];
      if (!phase) return;
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await target.screenshot({ path: `node_modules/.cache/accounts-${layout}-${name}-${phase}.png`, animations: 'disabled', caret: 'hide' });
    };
    await page.goto('/accounts');
    const cards = page.locator('.accounts-list__item');
    await expect(cards.locator('.accounts-list__name')).toHaveText(['Unknown icon account', 'Cash icon account', 'Custom icon account']);
    const archived = page.locator('#show-archived-switch');
    await expect(archived).not.toBeChecked();
    await capture(page.locator('.accounts-page'), 'list');
    await archived.check();
    await expect(cards).toHaveCount(4);
    const archivedCard = cards.filter({ hasText: 'Archived fixture account' });
    await expect(archivedCard).toBeVisible();
    await expect(archivedCard.getByRole('button', { name: 'Reorder Archived fixture account', exact: true })).toHaveCount(0);
    await archived.uncheck();
    await expect(cards).toHaveCount(3);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    const modal = page.locator('.modal');
    const name = modal.getByPlaceholder('Enter account name', { exact: true });
    await expect(modal.locator('.modal-title')).toHaveText('Add New Account');
    await expect(name).toHaveValue('');
    await expect(modal.getByRole('combobox')).toHaveValue('checking');
    await expect(modal.getByPlaceholder('Enter amount (e.g., 1,000.00)', { exact: true })).toHaveValue('');
    await expect(modal.getByTitle('Custom color', { exact: true })).toHaveValue('#0891b2');
    await expect(modal.getByRole('checkbox').nth(0)).toBeChecked();
    await expect(modal.getByRole('checkbox').nth(1)).toBeChecked();
    await expectIcon(modal.locator('svg[height="32"]'), FaUniversity);
    await capture(modal.locator('.modal-content'), 'add');
    await modal.getByRole('button', { name: 'Add Account', exact: true }).click();
    await expect(modal.getByText('Account name is required', { exact: true })).toBeVisible();
    await name.fill('   ');
    await modal.getByRole('button', { name: 'Add Account', exact: true }).click();
    await expect(modal.getByText('Account name is required', { exact: true })).toBeVisible();
    await name.fill('ab');
    await modal.getByRole('button', { name: 'Add Account', exact: true }).click();
    await expect(modal.getByText('Account name must be at least 3 characters', { exact: true })).toBeVisible();
    await name.fill('Unsaved account');
    await modal.getByRole('combobox').selectOption('savings');
    await modal.getByTitle('#16a34a', { exact: true }).click();
    await expect(modal.getByTitle('Custom color', { exact: true })).toHaveValue('#16a34a');
    await expect(modal.getByText('Unsaved account', { exact: true })).toBeVisible();
    await modal.getByRole('checkbox').nth(0).uncheck();
    await modal.getByRole('checkbox').nth(1).uncheck();
    await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(modal).toHaveCount(0);
    await expect(cards).toHaveCount(3);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(name).toHaveValue('');
    await expect(modal.getByRole('combobox')).toHaveValue('checking');
    await expect(modal.getByTitle('Custom color', { exact: true })).toHaveValue('#0891b2');
    await expect(modal.getByRole('checkbox').nth(0)).toBeChecked();
    await expect(modal.getByRole('checkbox').nth(1)).toBeChecked();
    await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(modal).toHaveCount(0);
    await cards.first().locator('.accounts-list__name').click();
    await expect(page).toHaveURL(/\/accounts\/icon-unknown$/);
    await expect(page.getByText('Unknown icon account', { exact: true })).toBeVisible();
    await expect(page.getByText('No balance history available.', { exact: true })).toBeVisible();
    await expect.poll(() => result.requests.find(request => request.url.pathname === '/api/v1/analytics/balance-trend')?.url.searchParams.get('account_ids')).toBe('icon-unknown');
    await capture(page.locator('main'), 'detail');
    await page.getByText('Records', { exact: true }).click();
    await expect(page.getByText('Unknown icon transaction', { exact: true })).toBeVisible();
    await expect.poll(() => result.requests.filter(request => request.url.pathname === '/api/v1/transactions').at(-1)?.url.searchParams.get('account_id')).toBe('icon-unknown');
    await page.getByText('Balance', { exact: true }).click();
    await expect(page.getByText('No balance history available.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await expect(modal.locator('.modal-title')).toHaveText('Edit Account');
    await expect(name).toHaveValue('Unknown icon account');
    await expect(modal.getByRole('combobox')).toHaveValue('cash');
    await expect(modal.getByTitle('Custom color', { exact: true })).toHaveValue('#2563eb');
    await expect(modal.getByPlaceholder('Enter amount (e.g., 1,000.00)', { exact: true })).toHaveValue('100');
    await capture(modal.locator('.modal-content'), 'edit');
    await name.fill('Unsaved edit');
    await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(modal).toHaveCount(0);
    await expect(page.getByText('Unknown icon account', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    const confirmation = page.locator('.swal2-popup');
    await expect(confirmation.getByText('Delete Account', { exact: true })).toBeVisible();
    await confirmation.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(confirmation).toHaveCount(0);
    await expect(page).toHaveURL(/\/accounts\/icon-unknown$/);
    expectReadOnly(result);
  });
}

test('category settings keep Gift fallback and custom child icons when expanded', async ({ page }) => {
  const result = await mockApi(page);
  await page.goto('/settings?section=categories');
  const parent = page.locator('.category-item').filter({ has: page.getByText('Unknown icon category', { exact: true }) });
  await expectIcon(parent.locator('.category-item__icon svg'), FaGift);
  await parent.locator('.category-item__content').first().click();
  const child = page.locator('.category-item--child').filter({ hasText: 'Custom icon category' });
  await expectIcon(child.locator('.category-item__icon svg'), FaPizzaSlice);
  expectReadOnly(result);
});

for (const [layout, width, height] of [['desktop', 1600, 1000], ['mobile', 390, 844]] as const) {
  test(`category settings preserve search, modal validation, parent selection and cancel on ${layout}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const result = await mockApi(page);
    await page.route('**/*', route => {
      const { hostname } = new URL(route.request().url());
      return hostname === '127.0.0.1' || hostname === 'localhost' ? route.fallback() : route.abort();
    });
    await page.goto('/settings?section=categories');
    const section = page.locator('.settings-section-content');
    const search = section.getByPlaceholder('Search categories...', { exact: true });
    const parent = section.locator('.categories-list > .list-group > .category-item').filter({ hasText: 'Unknown icon category' });
    await expect(parent).toBeVisible();
    const capture = async (target: Locator, name: string) => {
      const phase = process.env['CATEGORIES_CAPTURE'];
      if (!phase) return;
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await target.screenshot({ path: `node_modules/.cache/categories-${layout}-${name}-${phase}.png`, animations: 'disabled', caret: 'hide' });
    };
    await capture(section, 'initial');
    await search.fill('missing fixture');
    await expect(section.getByText('No categories available.', { exact: true })).toBeVisible();
    await search.fill('CUSTOM');
    await expect(parent).toBeVisible();
    await parent.locator('.category-item__content').first().click();
    const child = section.locator('.category-item--child').filter({ hasText: 'Custom icon category' });
    await expect(child).toBeVisible();
    await child.getByText('Custom icon category', { exact: true }).click();
    const modal = page.locator('.modal.show');
    await expect(modal.locator('.modal-title')).toHaveText('Edit Category');
    await expect(modal.getByPlaceholder('Enter category name')).toHaveValue('Custom icon category');
    await expect(modal.getByRole('combobox').first()).toBeDisabled();
    await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(modal).toHaveCount(0);
    await search.fill('');
    await section.getByRole('button', { name: 'Add Category', exact: true }).click();
    await expect(modal.locator('.modal-title')).toHaveText('Add New Category');
    const name = modal.getByPlaceholder('Enter category name');
    await expect(name).toHaveValue('');
    await expect(modal.getByRole('combobox').nth(0)).toHaveValue('expense');
    await expect(modal.getByRole('combobox').nth(1)).toHaveValue('WANT');
    await expect(modal.getByRole('checkbox')).not.toBeChecked();
    await capture(modal.locator('.modal-content'), 'add');
    await modal.getByRole('button', { name: 'Add Category', exact: true }).click();
    await expect(modal.getByText('Category name is required', { exact: true })).toBeVisible();
    await name.fill('a');
    await modal.getByRole('button', { name: 'Add Category', exact: true }).click();
    await expect(modal.getByText('Category name must be at least 2 characters', { exact: true })).toBeVisible();
    await modal.locator('[aria-haspopup="listbox"]').click();
    const options = modal.getByRole('listbox');
    await expect(options.getByText('Custom icon category', { exact: true })).toHaveCount(0);
    await options.getByText('Unknown icon category', { exact: true }).click();
    await expect(modal.getByRole('combobox').first()).toBeDisabled();
    await expect(modal.getByText('Color is inherited from parent category', { exact: true })).toBeVisible();
    await modal.getByTitle('Clear selection', { exact: true }).click();
    await expect(modal.getByRole('combobox').first()).toBeEnabled();
    await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(modal).toHaveCount(0);
    await expect(parent).toBeVisible();
    expectReadOnly(result);
  });
}

async function captureLabels(target: Locator, layout: string, name: string) {
  const phase = process.env['LABELS_CAPTURE'];
  if (!phase) return;
  await target.page().evaluate(() => document.fonts.ready.then(() => undefined));
  await target.screenshot({ path: `node_modules/.cache/labels-${layout}-${name}-${phase}.png`, animations: 'disabled', caret: 'hide' });
}

for (const [layout, width, height] of [['desktop', 1600, 1000], ['mobile', 390, 844]] as const) {
  test(`labels settings preserve search, add/edit validation, colors and cancel on ${layout}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const result = await mockApi(page, true);
    await page.route('**/*', route => {
      const { hostname } = new URL(route.request().url());
      return hostname === '127.0.0.1' || hostname === 'localhost' ? route.fallback() : route.abort();
    });
    await page.goto('/settings?section=labels');
    const section = page.locator('.settings-section-content');
    const rows = section.locator('.label-list-item');
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toHaveCSS('border-left-color', 'rgb(52, 152, 219)');
    await captureLabels(section, layout, 'initial');
    const search = section.getByPlaceholder('Search labels...', { exact: true });
    await search.fill('missing fixture');
    await expect(section.getByText('No labels found matching your search.', { exact: true })).toBeVisible();
    await search.fill('ALPHA');
    await expect(rows).toHaveCount(1);
    await search.fill(' Alpha ');
    await expect(rows).toHaveCount(0);
    await search.fill('ALPHA');
    await rows.first().getByText('Alpha label', { exact: true }).click();
    // Wait for the modal to unmount on cancel, not just for its show class to
    // disappear: its exit-transition focus trap still owns focus until then.
    const modal = page.locator('.modal');
    const name = modal.getByPlaceholder('Enter label name', { exact: true });
    await expect(modal.locator('.modal-title')).toHaveText('Edit Label');
    await expect(name).toHaveValue('Alpha label');
    await expect(modal.getByPlaceholder('#3498db', { exact: true })).toHaveValue('#3498db');
    await captureLabels(modal.locator('.modal-content'), layout, 'edit');
    await name.fill('Unsaved edit');
    await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(modal).toHaveCount(0);
    await expect(rows.first().getByText('Alpha label', { exact: true })).toBeVisible();
    await search.fill('');
    await expect(search).toHaveValue('');
    await expect(rows).toHaveCount(3);
    await section.getByRole('button', { name: 'Add Label', exact: true }).click();
    await expect(modal.locator('.modal-title')).toHaveText('Add Label');
    await expect(name).toHaveValue('');
    await expect(name).toHaveAttribute('maxlength', '50');
    await expect(modal.getByPlaceholder('#3498db', { exact: true })).toHaveValue('#3498db');
    await captureLabels(modal.locator('.modal-content'), layout, 'add');
    await modal.getByRole('button', { name: 'Add Label', exact: true }).click();
    await expect(modal.getByText('Label name is required', { exact: true })).toBeVisible();
    await name.fill('   ');
    await modal.getByRole('button', { name: 'Add Label', exact: true }).click();
    await expect(modal.getByText('Label name is required', { exact: true })).toBeVisible();
    await name.fill(' New label ');
    await modal.getByRole('button', { name: 'Select color #2ecc71', exact: true }).click();
    await expect(modal.getByPlaceholder('#3498db', { exact: true })).toHaveValue('#2ecc71');
    await expect(modal.locator('.badge')).toHaveText('New label');
    await expect(modal.locator('.badge')).toHaveCSS('background-color', 'rgb(46, 204, 113)');
    await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(modal).toHaveCount(0);
    await section.getByRole('button', { name: 'Add Label', exact: true }).click();
    await expect(name).toHaveValue('');
    await expect(modal.getByPlaceholder('#3498db', { exact: true })).toHaveValue('#3498db');
    await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(modal).toHaveCount(0);
    await rows.first().locator('.label-menu-toggle').click();
    await rows.first().getByText('Delete', { exact: true }).click();
    const confirmation = page.locator('.swal2-popup');
    await expect(confirmation.getByText('Delete Label', { exact: true })).toBeVisible();
    await confirmation.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(confirmation).toHaveCount(0);
    await expect(rows).toHaveCount(3);
    expectReadOnly(result);
  });

  test(`labels selection preserves search, badges, clear and disjoint query IDs on ${layout}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const result = await mockApi(page, true);
    await page.goto('/transactions');
    if (layout === 'mobile') await page.getByRole('button', { name: 'Toggle Filters', exact: true }).click();
    const sidebar = page.locator(layout === 'mobile' ? '.offcanvas.show' : '.desktop-filter-sidebar');
    const field = (id: string) => sidebar.locator(`label[for="${id}"]`).locator('..').locator('.dropdown');
    const included = field('labelFilter');
    const excluded = field('excludeLabelFilter');
    const open = async (root: Locator) => {
      await root.locator(':scope > .dropdown-toggle').click();
      await expect(root.getByPlaceholder('Search labels...', { exact: true })).toBeVisible();
    };
    const close = async (id: string) => {
      await sidebar.locator(`label[for="${id}"]`).click();
      await expect(field(id).locator('.dropdown-menu.show')).toHaveCount(0);
    };
    const item = (root: Locator, text: string) => root.locator('.dropdown-item').filter({ has: page.getByText(text, { exact: true }) });
    const query = async (key: string, ids: string | null) => {
      await expect.poll(() => result.requests.filter(request => request.url.pathname === '/api/v1/transactions').at(-1)?.url.searchParams.get(key)).toBe(ids);
    };
    await open(included);
    const search = included.getByPlaceholder('Search labels...', { exact: true });
    await search.fill('ALPHA');
    await expect(included.locator('.dropdown-item')).toHaveCount(1);
    await search.fill(' Alpha ');
    await expect(included.getByText('No labels found', { exact: true })).toBeVisible();
    await close('labelFilter');
    await open(included);
    await expect(search).toHaveValue('');
    for (const label of labels) await item(included, label.name).click();
    await query('label_ids', 'label-alpha,label-beta,label-gamma');
    await expect(included.getByText('3 labels selected', { exact: true })).toBeVisible();
    await expect(included.getByText('+1 more', { exact: true })).toBeVisible();
    await expect(included.locator('.dropdown-toggle .badge').first()).toHaveCSS('background-color', 'rgb(52, 152, 219)');
    await captureLabels(included.locator('.dropdown-menu'), layout, 'selected');
    await close('labelFilter');
    await included.locator('.dropdown-toggle .badge').first().locator('svg').click();
    await query('label_ids', 'label-beta,label-gamma');
    await expect(included.locator('.dropdown-menu.show')).toHaveCount(0);
    await included.getByRole('button', { name: 'Clear selected labels', exact: true }).click();
    await query('label_ids', null);
    await expect(included.getByText('All labels', { exact: true })).toBeVisible();
    await open(included);
    await item(included, 'Alpha label').click();
    await query('label_ids', 'label-alpha');
    await close('labelFilter');
    await open(excluded);
    await item(excluded, 'Alpha label').click();
    await query('exclude_label_ids', 'label-alpha');
    await query('label_ids', null);
    await close('excludeLabelFilter');
    await open(included);
    await item(included, 'Alpha label').click();
    await query('label_ids', 'label-alpha');
    await query('exclude_label_ids', null);
    await close('labelFilter');
    await expect(excluded.getByText('No excluded labels', { exact: true })).toBeVisible();
    if (layout === 'mobile') {
      await page.getByRole('button', { name: 'Show Result', exact: true }).click();
      await expect(page.locator('.offcanvas.show')).toHaveCount(0);
    }
    expectReadOnly(result);
  });
}

test('dashboard and records retain optional icons without substituting Wallet or Gift', async ({ page }) => {
  const result = await mockApi(page);
  await page.addInitScript(() => localStorage.setItem('dashboard-widget-visibility', JSON.stringify({ netWorth: false, balanceTrend: false, expensesByCategory: false, incomeVsExpenses: false, recentTransactions: true, budgetStatus: false })));
  await page.goto('/dashboard');
  const recent = page.locator('.dashboard-controls__widgets .records-item');
  const unknown = recent.filter({ hasText: 'Unknown icon transaction' }).locator('.records-item-icon');
  await expect(unknown).toBeVisible();
  await expect(unknown.locator('svg')).toHaveCount(0);
  await expectIcon(recent.filter({ hasText: 'Valid icon transaction' }).locator('.records-item-icon svg'), FaPizzaSlice);
  await expect(page.locator('.account-card')).toHaveCount(3);
  // AccountCard currently ignores its icon prop; this refactor must not add UI.
  await expect(page.locator('.account-card svg')).toHaveCount(0);
  await page.goto('/transactions');
  const records = page.locator('.records-item-card');
  const unknownRecord = records.filter({ hasText: 'Unknown icon transaction' }).locator('.records-item-icon');
  await expect(unknownRecord).toBeVisible();
  await expect(unknownRecord.locator('svg')).toHaveCount(0);
  await expectIcon(records.filter({ hasText: 'Valid icon transaction' }).locator('.records-item-icon svg'), FaPizzaSlice);
  expectReadOnly(result);
});
