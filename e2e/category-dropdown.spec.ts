import { expect, test, type Locator, type Page } from '@playwright/test';

// All API paths are fulfilled locally: no login, real user or database mutation.
test.use({ serviceWorkers: 'block', timezoneId: 'UTC', viewport: { width: 1600, height: 1000 } });
const timestamp = '2026-12-21T12:00:00Z';
const categories = [
  { id: 'food', name: 'Food', parent_id: null, icon: 'FaGift', color: '#2563eb' },
  { id: 'coffee', name: 'Coffee', parent_id: 'food', icon: null, color: '#ff0000' },
  { id: 'groceries', name: 'Groceries', parent_id: 'food', icon: 'FaShoppingCart', color: '#ff0000' },
  { id: 'salary', name: 'Salary', parent_id: null, icon: 'FaWallet', color: '#16a34a' },
].map(category => ({ ...category, type: 'expense', nature: 'NEED', is_active: true, created_at: timestamp, updated_at: timestamp }));

async function mockApi(page: Page) {
  const errors: string[] = [];
  const requests: { method: string; url: URL }[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    requests.push({ method: route.request().method(), url });
    let data: unknown = [];
    if (url.pathname === '/api/v1/auth/me') {
      data = { user: { id: 'category-fixture', email: 'category@example.invalid', username: 'category', full_name: 'Category Fixture', timezone: 'UTC', has_ai_access: false } };
    } else if (url.pathname === '/api/v1/categories') {
      data = categories;
    } else if (url.pathname === '/api/v1/user/settings') {
      data = { locale: 'en-US' };
    }
    await route.fulfill({ status: 200, json: { success: true, data, meta: { page: 1, limit: 50, total: Array.isArray(data) ? data.length : 0, totalPages: 1 } } });
  });
  return { errors, requests };
}

function dropdown(scope: Locator) {
  return scope.locator('label[for="categoryFilter"]').locator('..').locator(':scope > .position-relative');
}
function item(root: Locator, name: string) {
  return root.locator('.category-dropdown-item').filter({ has: root.page().getByText(name, { exact: true }) });
}
async function open(root: Locator) {
  await root.locator(':scope > .d-flex').click();
  await expect(root.getByPlaceholder('Search categories', { exact: true })).toBeFocused();
}
async function query(result: Awaited<ReturnType<typeof mockApi>>, ids: string | null) {
  await expect.poll(() => result.requests.filter(request => request.url.pathname === '/api/v1/transactions').at(-1)?.url.searchParams.get('category_ids')).toBe(ids);
}
function readOnly(result: Awaited<ReturnType<typeof mockApi>>) {
  expect(result.errors).toEqual([]);
  expect(result.requests.filter(request => request.method !== 'GET')).toEqual([]);
}

// Optional baseline/final captures stay in ignored cache, not in the commit.
async function capture(panel: Locator, name: string) {
  const phase = process.env['CATEGORY_CAPTURE'];
  if (phase) {
    await panel.page().evaluate(() => document.fonts.ready.then(() => undefined));
    await panel.screenshot({ path: `node_modules/.cache/category-dropdown-${name}-${phase}.png`, animations: 'disabled', caret: 'hide' });
  }
}

test('parent row expands, partial checkbox clears children, and select-all preserves query IDs', async ({ page }) => {
  const result = await mockApi(page);
  await page.goto('/transactions');
  const root = dropdown(page.locator('.desktop-filter-sidebar'));
  await open(root);
  await item(root, 'Food').click();
  await expect(item(root, 'Coffee')).toBeVisible();
  await expect(item(root, 'Food').locator('input')).not.toBeChecked();
  await item(root, 'Coffee').click();
  await query(result, 'coffee');
  await expect.poll(() => item(root, 'Food').locator('input').evaluate((input: HTMLInputElement) => input.indeterminate)).toBe(true);
  await item(root, 'Food').locator('.me-2').first().click();
  await query(result, null);
  await expect(item(root, 'Coffee')).toBeVisible();
  await expect(item(root, 'Coffee').locator('input')).not.toBeChecked();
  await root.getByLabel('Select All', { exact: true }).check();
  await query(result, 'food,coffee,groceries,salary');
  await root.getByLabel('Unselect All', { exact: true }).uncheck();
  await query(result, null);
  await item(root, 'Salary').click();
  await query(result, 'salary');
  // The existing floating panel can overlap the trigger; clear while closed.
  await page.getByText('No records found', { exact: true }).click();
  await expect(root.getByPlaceholder('Search categories')).toHaveCount(0);
  await root.getByRole('button', { name: 'Clear selection', exact: true }).click();
  await query(result, null);
  await expect(root.getByPlaceholder('Search categories')).toHaveCount(0);
  await open(root);
  readOnly(result);
});

test('search retains parent checked-vs-toggle asymmetry, raw whitespace and reset on close', async ({ page }) => {
  const result = await mockApi(page);
  await page.goto('/transactions');
  const root = dropdown(page.locator('.desktop-filter-sidebar'));
  await open(root);
  const search = root.getByPlaceholder('Search categories', { exact: true });
  await search.fill('Food');
  await expect(root.locator('.category-dropdown-item')).toHaveCount(1);
  await item(root, 'Food').click();
  await query(result, 'coffee,groceries');
  await expect(search).toHaveValue('');
  await search.fill('Food');
  await expect(item(root, 'Food').locator('input')).not.toBeChecked();
  await search.fill(' Food ');
  await expect(root.getByText('No categories found', { exact: true })).toBeVisible();
  await search.fill('   ');
  await expect(root.getByText('No categories found', { exact: true })).toHaveCount(0);
  // Raw truthy whitespace selects the flat-search render branch, but the
  // trimmed empty-check returns allCategories and shouldShowCategory=true.
  await expect(root.locator('.category-dropdown-item')).toHaveCount(4);
  await search.fill('missing');
  await root.getByRole('button', { name: 'Clear search', exact: true }).click();
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
  await item(root, 'Food').click();
  await search.fill('Coffee');
  await page.getByText('No records found', { exact: true }).click();
  await expect(search).toHaveCount(0);
  await open(root);
  await expect(root.getByPlaceholder('Search categories')).toHaveValue('');
  await expect(item(root, 'Coffee')).toBeVisible();
  readOnly(result);
});

test('child inherits parent color/icon and floating panel keeps geometry on resize', async ({ page }) => {
  const result = await mockApi(page);
  await page.goto('/transactions');
  const root = dropdown(page.locator('.desktop-filter-sidebar'));
  await open(root);
  await item(root, 'Food').click();
  const parentIcon = await item(root, 'Food').locator('svg').first().innerHTML();
  await expect(item(root, 'Coffee').locator('.rounded-circle')).toHaveCSS('background-color', 'rgb(37, 99, 235)');
  expect(await item(root, 'Coffee').locator('svg').innerHTML()).toBe(parentIcon);
  const panel = root.locator(':scope > .bg-white');
  await capture(panel, 'desktop');
  await page.setViewportSize({ width: 1400, height: 850 });
  await expect.poll(async () => {
    const bounds = await panel.boundingBox();
    return bounds ? bounds.x >= 0 && bounds.x + bounds.width <= 1400 && bounds.y >= 0 && bounds.y + bounds.height <= 850 : false;
  }).toBe(true);
  await expect.poll(async () => {
    const bounds = await root.boundingBox();
    const minimum = Number.parseFloat(await panel.evaluate(element => (element as HTMLElement).style.minWidth));
    return bounds ? Math.abs(minimum - bounds.width) < 2 : false;
  }).toBe(true);
  readOnly(result);
});

test('mobile offcanvas keeps child selection and panel flow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const result = await mockApi(page);
  await page.goto('/transactions');
  await page.getByRole('button', { name: 'Toggle Filters', exact: true }).click();
  const root = dropdown(page.locator('.offcanvas.show'));
  await open(root);
  await item(root, 'Food').click();
  await capture(root.locator(':scope > .bg-white'), 'mobile');
  await item(root, 'Coffee').click();
  await query(result, 'coffee');
  await page.getByRole('button', { name: 'Show Result', exact: true }).click();
  await expect(page.locator('.offcanvas.show')).toHaveCount(0);
  readOnly(result);
});
