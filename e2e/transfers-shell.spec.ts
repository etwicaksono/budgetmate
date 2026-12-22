import { expect, test, type Page } from '@playwright/test';

// Transfers page shell regression (TRF-12-01). Every /api/** request is fulfilled by a
// read-only local fake: no login, real user, live database or third-party request.
// The page is a placeholder whose two CTAs call an empty handler, so these tests only
// prove the shell renders and stays a no-op; they do not exercise transferService/CRUD.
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
      ? { user: { id: 'transfers-fixture', email: 'transfers@example.invalid', username: 'transfersfixture', full_name: 'Transfers Fixture', timezone: 'UTC', has_ai_access: false } }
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
  expect(api.requests.some(request => request.method === 'GET' && request.path === '/api/v1/auth/me')).toBe(true);
  expect(api.requests.filter(request => request.method !== 'GET')).toEqual([]);
  expect(api.errors).toEqual([]);
}

// Layers a working transfer modal/confirmation would render; the placeholder must open none.
const overlays = '.modal.show, .offcanvas.show, .swal2-popup, [role="dialog"]';

// Optional baseline/final captures stay in ignored cache, not in the commit.
async function capture(page: Page, scene: string) {
  const phase = process.env['TRANSFERS_CAPTURE'];
  if (!phase) return;
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.screenshot({ path: `node_modules/.cache/transfers-shell-${scene}-${phase}.png`, animations: 'disabled', caret: 'hide' });
}

async function expectShellAndNoOpCtas(page: Page, api: FakeApi) {
  await expect(page.getByRole('heading', { name: 'Transfers', level: 1 })).toBeVisible();
  await expect(page.getByText('Move money between your accounts', { exact: true })).toBeVisible();
  await expect(page.getByText('No transfers yet', { exact: true })).toBeVisible();
  await expect(page.getByText('Transfer money between your accounts to keep track of fund movements', { exact: true })).toBeVisible();
  const newTransfer = page.getByRole('button', { name: /New Transfer$/ });
  const createTransfer = page.getByRole('button', { name: 'Create Transfer', exact: true });
  await expect(newTransfer).toHaveCount(1);
  await expect(createTransfer).toHaveCount(1);
  await expect(page.locator(overlays)).toHaveCount(0);

  const urlBefore = page.url();
  const requestsBefore = api.requests.length;
  for (const cta of [newTransfer, createTransfer]) {
    await cta.click();
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await expect(page).toHaveURL(urlBefore);
    await expect(page.locator(overlays)).toHaveCount(0);
    await expect(page.getByText('No transfers yet', { exact: true })).toBeVisible();
  }
  expect(api.requests.length).toBe(requestsBefore);
}

test('transfers shell renders placeholder read-only and both CTAs are no-ops on desktop', async ({ page }) => {
  const api = await mockApi(page);
  await blockExternalRequests(page);
  await page.goto('/transfers');
  await expectShellAndNoOpCtas(page, api);
  await capture(page, 'desktop');
  expectReadOnly(api);
});

test('mobile transfers shell renders placeholder read-only and both CTAs are no-ops', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const api = await mockApi(page);
  await blockExternalRequests(page);
  await page.goto('/transfers');
  await expectShellAndNoOpCtas(page, api);
  await capture(page, 'mobile');
  expectReadOnly(api);
});
