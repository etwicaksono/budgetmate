import { expect, test, type Locator, type Page } from '@playwright/test';

// Every /api/** request is fulfilled by a local stateful fake: no login, real
// user, live database or third-party request. Mutations only touch the fake.
test.use({ serviceWorkers: 'block', timezoneId: 'UTC', viewport: { width: 1600, height: 1000 } });
const timestamp = '2026-12-21T12:00:00Z';
const categories = [
  { id: 'food', name: 'Food', parent_id: null, icon: 'FaGift', color: '#2563eb' },
].map(category => ({ ...category, type: 'expense', nature: 'NEED', is_active: true, created_at: timestamp, updated_at: timestamp }));

interface FakeFilter {
  id: string;
  name: string;
  context: string;
  filters: unknown;
  sort_order: number;
  created_at: string;
  updated_at: string;
}
interface FakeApi {
  filters: FakeFilter[];
  failNext: { post: boolean; put: boolean; delete: boolean };
  gate: Promise<void> | null;
  mutations: { method: string; path: string; body: unknown }[];
  requests: { method: string; path: string }[];
  errors: string[];
}
function seed(ids: string[]): FakeFilter[] {
  return ids.map((id, index) => ({ id, name: id.charAt(0).toUpperCase() + id.slice(1), context: 'transaction', filters: { selectedCategoryIds: [], selectedAccountIds: [] }, sort_order: index, created_at: timestamp, updated_at: timestamp }));
}

async function mockApi(page: Page, initial: FakeFilter[] = seed(['alpha', 'beta'])): Promise<FakeApi> {
  const api: FakeApi = { filters: initial.map(filter => ({ ...filter })), failNext: { post: false, put: false, delete: false }, gate: null, mutations: [], requests: [], errors: [] };
  page.on('pageerror', error => api.errors.push(error.message));
  let nextId = initial.length + 1;
  await page.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const path = url.pathname;
    api.requests.push({ method, path });
    const ok = (data: unknown, status = 200) => route.fulfill({ status, json: { success: true, data, meta: { page: 1, limit: 50, total: Array.isArray(data) ? data.length : 0, totalPages: 1 } } });
    const fail = (code: string, message: string, status: number) => route.fulfill({ status, json: { success: false, error: { code, message } } });
    const body = () => (request.postData() ? request.postDataJSON() : {});
    const item = /^\/api\/v1\/saved-filters\/([^/]+)$/.exec(path);
    if (path === '/api/v1/auth/me') {
      await ok({ user: { id: 'saved-filter-fixture', email: 'saved-filter@example.invalid', username: 'savedfilter', full_name: 'Saved Filter Fixture', timezone: 'UTC', has_ai_access: false } });
    } else if (path === '/api/v1/categories') {
      await ok(categories);
    } else if (path === '/api/v1/user/settings') {
      await ok({ locale: 'en-US' });
    } else if (path === '/api/v1/saved-filters' && method === 'GET') {
      await ok(api.filters);
    } else if (path === '/api/v1/saved-filters' && method === 'POST') {
      const payload = body() as { name: string; context: string; filters: unknown };
      api.mutations.push({ method, path, body: payload });
      if (api.gate) await api.gate;
      if (api.failNext.post) {
        api.failNext.post = false;
        await fail('CREATE_ERROR', 'Failed to create saved filter', 500);
      } else if (api.filters.some(filter => filter.name === payload.name.trim())) {
        await fail('DUPLICATE_NAME', 'A filter with this name already exists', 409);
      } else {
        const created = { id: `created-${nextId++}`, name: payload.name.trim(), context: payload.context, filters: payload.filters, sort_order: api.filters.length, created_at: timestamp, updated_at: timestamp };
        api.filters.push(created);
        await ok(created, 201);
      }
    } else if (path === '/api/v1/saved-filters/reorder' && method === 'PUT') {
      const payload = body() as { filterIds: string[] };
      api.mutations.push({ method, path, body: payload });
      api.filters.sort((a, b) => payload.filterIds.indexOf(a.id) - payload.filterIds.indexOf(b.id));
      api.filters.forEach((filter, index) => { filter.sort_order = index; });
      await ok(null);
    } else if (item && method === 'PUT') {
      const payload = body() as { name?: string; filters?: unknown };
      api.mutations.push({ method, path, body: payload });
      if (api.gate) await api.gate;
      if (api.failNext.put) {
        api.failNext.put = false;
        await fail('UPDATE_ERROR', 'Failed to update saved filter', 500);
      } else if (api.filters.some(filter => filter.id !== item[1] && filter.name === payload.name)) {
        await fail('DUPLICATE_NAME', 'A filter with this name already exists', 409);
      } else {
        const filter = api.filters.find(candidate => candidate.id === item[1]);
        if (filter && payload.name) filter.name = payload.name;
        await ok(filter ?? null);
      }
    } else if (item && method === 'DELETE') {
      api.mutations.push({ method, path, body: null });
      api.filters = api.filters.filter(filter => filter.id !== item[1]);
      await ok(null);
    } else {
      // Unknown endpoints stay fulfilled so no request escapes to the network.
      await ok([]);
    }
  });
  return api;
}

const desktop = (page: Page) => page.locator('.desktop-filter-sidebar');
const openMenu = (scope: Locator) => scope.locator('.dropdown-menu.show');
const openModal = (page: Page) => page.locator('.modal.show');
function manageItem(page: Page, name: string) {
  return page.locator('.modal.show li').filter({ has: page.getByText(name, { exact: true }) });
}
function listNames(page: Page) {
  return page.locator('.modal.show li .fw-medium').allTextContents();
}
async function openFilterMenu(scope: Locator) {
  await scope.locator('.filter-selector-toggle').click();
  return openMenu(scope);
}
async function openSaveMenu(scope: Locator) {
  await scope.locator('#saved-filter-save-btn').click();
  return openMenu(scope);
}
async function openSaveAsNew(page: Page, scope: Locator) {
  await (await openSaveMenu(scope)).getByRole('button', { name: 'Save as new', exact: true }).click();
  return openModal(page);
}
async function openUpdate(page: Page, scope: Locator, name: string) {
  await (await openSaveMenu(scope)).getByRole('button', { name: `Update ${name}`, exact: true }).click();
  return openModal(page);
}
async function openManage(page: Page, scope: Locator) {
  await (await openFilterMenu(scope)).getByRole('button', { name: 'Manage filters', exact: true }).click();
  return openModal(page);
}
const saveButton = (modal: Locator) => modal.locator('.modal-footer button');
const nameInput = (modal: Locator) => modal.locator('.modal-body input');
function expectNoMutations(api: FakeApi) {
  expect(api.errors).toEqual([]);
  expect(api.mutations).toEqual([]);
}

// Optional baseline/final captures stay in ignored cache, not in the commit.
async function capture(page: Page, name: string) {
  const phase = process.env['SAVED_FILTER_CAPTURE'];
  if (phase) {
    const content = page.locator('.modal.show .modal-content');
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await content.screenshot({ path: `node_modules/.cache/saved-filters-${name}-${phase}.png`, animations: 'disabled', caret: 'hide' });
  }
}

test('save as new trims, blocks blank, shows duplicate/failure errors, resets on hide and saves via Enter', async ({ page }) => {
  const api = await mockApi(page);
  await page.goto('/transactions');
  const sidebar = desktop(page);
  let modal = await openSaveAsNew(page, sidebar);
  await expect(modal.locator('.modal-title')).toHaveText('Save Filter');
  // Original lifecycle: the Modal moves focus to the dialog on open, so the
  // input's autoFocus is not effective for the save-as-new modal.
  await expect(nameInput(modal)).not.toBeFocused();
  await expect(nameInput(modal)).toHaveAttribute('placeholder', 'e.g. Food & Dining');
  await expect(saveButton(modal)).toBeDisabled();
  await nameInput(modal).fill('   ');
  await expect(saveButton(modal)).toBeDisabled();
  await nameInput(modal).press('Enter');
  expect(api.mutations).toEqual([]);
  await capture(page, 'save-desktop');

  // Hide via the header button resets name and error, but not the loading flag path.
  await modal.locator('.btn-close').click();
  await expect(page.locator('.modal.show')).toHaveCount(0);
  modal = await openSaveAsNew(page, sidebar);
  await expect(nameInput(modal)).toHaveValue('');
  await expect(nameInput(modal)).not.toHaveClass(/is-invalid/);

  // Duplicate name keeps the modal open with the exact error string.
  await nameInput(modal).fill('  Beta  ');
  await saveButton(modal).click();
  await expect(nameInput(modal)).toHaveClass(/is-invalid/);
  await expect(modal.getByText('"Beta" already exists', { exact: true })).toBeVisible();
  await expect(saveButton(modal)).toBeEnabled();
  expect(api.mutations).toEqual([{ method: 'POST', path: '/api/v1/saved-filters', body: expect.objectContaining({ name: 'Beta', context: 'transaction' }) }]);
  await expect(nameInput(modal)).toHaveValue('  Beta  ');

  // Editing clears the error; a server failure shows the generic message.
  await nameInput(modal).fill('Draft');
  await expect(modal.getByText('"Beta" already exists', { exact: true })).toHaveCount(0);
  api.failNext.post = true;
  await nameInput(modal).press('Enter');
  await expect(modal.getByText('Failed to save filter. Please try again.', { exact: true })).toBeVisible();
  await expect(page.locator('.modal.show')).toBeVisible();

  // While the request is pending the button is disabled and labelled "Saving…".
  let release!: () => void;
  api.gate = new Promise<void>(resolve => { release = resolve; });
  await nameInput(modal).press('Enter');
  await expect(saveButton(modal)).toBeDisabled();
  await expect(saveButton(modal)).toHaveText('Saving…');
  release();
  api.gate = null;
  await expect(page.locator('.modal.show')).toHaveCount(0);
  expect(api.mutations.at(-1)).toEqual({ method: 'POST', path: '/api/v1/saved-filters', body: expect.objectContaining({ name: 'Draft' }) });
  // Success selects the created filter and the name was trimmed.
  await expect(sidebar.locator('.filter-selector-toggle')).toContainText('Draft');
  expect(api.errors).toEqual([]);
});

test('update modal is prefilled per active filter, renames via button/Enter and reports duplicate or failure', async ({ page }) => {
  const api = await mockApi(page);
  await page.goto('/transactions');
  const sidebar = desktop(page);
  const idleColor = await sidebar.locator('.filter-selector-toggle').evaluate(element => getComputedStyle(element).color);
  const saveMenu = await openSaveMenu(sidebar);
  await expect(saveMenu.getByRole('button', { name: /Update/ })).toHaveCount(0);
  await saveMenu.getByRole('button', { name: 'Save as new', exact: true }).click();
  await openModal(page).locator('.btn-close').click();
  await expect(page.locator('.modal.show')).toHaveCount(0);

  await (await openFilterMenu(sidebar)).getByText('Alpha', { exact: true }).click();
  await expect(sidebar.locator('.filter-selector-toggle')).toContainText('Alpha');
  await expect(sidebar.locator('.filter-selector-toggle')).not.toHaveCSS('color', idleColor);
  let modal = await openUpdate(page, sidebar, 'Alpha');
  await expect(modal.locator('.modal-title')).toHaveText('Update Alpha');
  await expect(nameInput(modal)).toHaveValue('Alpha');
  await expect(nameInput(modal)).toHaveAttribute('placeholder', 'Filter name…');
  await capture(page, 'update-desktop');
  await nameInput(modal).fill('zz');
  await modal.locator('.btn-close').click();
  await expect(page.locator('.modal.show')).toHaveCount(0);
  modal = await openUpdate(page, sidebar, 'Alpha');
  await expect(nameInput(modal)).toHaveValue('Alpha');

  await nameInput(modal).fill('Beta');
  await nameInput(modal).press('Enter');
  await expect(modal.getByText('"Beta" already exists', { exact: true })).toBeVisible();
  expect(api.mutations.at(-1)).toEqual({ method: 'PUT', path: '/api/v1/saved-filters/alpha', body: expect.objectContaining({ name: 'Beta', context: 'transaction', filters: expect.any(Object) }) });
  await expect(modal.locator('.modal-title')).toHaveText('Update Alpha');

  api.failNext.put = true;
  await nameInput(modal).fill('Gamma');
  await saveButton(modal).click();
  await expect(modal.getByText('Failed to save filter. Please try again.', { exact: true })).toBeVisible();

  await saveButton(modal).click();
  await expect(page.locator('.modal.show')).toHaveCount(0);
  await expect(sidebar.locator('.filter-selector-toggle')).toContainText('Gamma');
  await expect(api.filters.map(filter => filter.name)).toEqual(['Gamma', 'Beta']);
  expect(api.errors).toEqual([]);
});

test('filter selector toggles active filter, clear button and reset keep the page read-only', async ({ page }) => {
  const api = await mockApi(page);
  await page.goto('/transactions');
  const sidebar = desktop(page);
  await expect(sidebar.locator('.filter-selector-toggle')).toContainText('Select filter');
  const menu = await openFilterMenu(sidebar);
  await expect(menu.getByText('No saved filters yet', { exact: true })).toHaveCount(0);
  await menu.getByText('Beta', { exact: true }).click();
  await expect(sidebar.locator('.filter-selector-toggle')).toContainText('Beta');
  await expect(openMenu(sidebar)).toHaveCount(0);
  const activeMenu = await openFilterMenu(sidebar);
  await expect(activeMenu.locator('.bg-primary').filter({ hasText: 'Beta' })).toContainText('✓');
  await activeMenu.getByText('Beta', { exact: true }).click();
  await expect(sidebar.locator('.filter-selector-toggle')).toContainText('Select filter');
  await (await openFilterMenu(sidebar)).getByText('Alpha', { exact: true }).click();
  await expect(sidebar.locator('.filter-selector-toggle')).toContainText('Alpha');
  await sidebar.locator('.filter-selector-toggle button[aria-label="Clear search"]').click();
  await expect(sidebar.locator('.filter-selector-toggle')).toContainText('Select filter');
  await sidebar.getByRole('button', { name: 'Reset all filters', exact: true }).click();
  await expect(sidebar.locator('.filter-selector-toggle')).toContainText('Select filter');
  expectNoMutations(api);
});

test('manage filters renames via Enter, save button, Escape and blur; duplicate Swal and failed rename follow original semantics', async ({ page }) => {
  const api = await mockApi(page);
  await page.goto('/transactions');
  const sidebar = desktop(page);
  const modal = await openManage(page, sidebar);
  await expect(modal.locator('.modal-title')).toHaveText('Manage Saved Filters');
  await capture(page, 'manage-desktop');
  expect(await listNames(page)).toEqual(['Alpha', 'Beta']);

  // Rename via Enter sends the trimmed name and closes the editor.
  await modal.getByRole('button', { name: 'Rename Alpha', exact: true }).click();
  const rename = modal.locator('.modal-body input');
  await expect(rename).toBeFocused();
  await rename.fill('  Alpha Prime  ');
  await rename.press('Enter');
  await expect(modal.locator('.modal-body input')).toHaveCount(0);
  expect(api.mutations.at(-1)).toEqual({ method: 'PUT', path: '/api/v1/saved-filters/alpha', body: { name: 'Alpha Prime' } });
  expect(await listNames(page)).toEqual(['Alpha Prime', 'Beta']);

  // Blur to another element inside the same list item keeps editing; blur outside closes it.
  await modal.getByRole('button', { name: 'Rename Alpha Prime', exact: true }).click();
  // While renaming the name text becomes the input value, so address the row by index.
  const grip = page.locator('.modal.show li').nth(0).locator('[title="Drag to reorder"]');
  await modal.locator('.modal-body input').click();
  await grip.click();
  await expect(modal.locator('.modal-body input')).toHaveValue('Alpha Prime');
  // Blur only fires from the focused input; a non-focusable target gives relatedTarget null.
  await modal.locator('.modal-body input').click();
  await modal.locator('.modal-title').click();
  await expect(modal.locator('.modal-body input')).toHaveCount(0);
  expect(api.mutations).toHaveLength(1);

  // Escape cancels the rename; the react-bootstrap Modal also closes on the same
  // document keydown, which is the original lifecycle.
  await modal.getByRole('button', { name: 'Rename Alpha Prime', exact: true }).click();
  await modal.locator('.modal-body input').fill('Ignored');
  await modal.locator('.modal-body input').press('Escape');
  await expect(page.locator('.modal.show')).toHaveCount(0);
  expect(api.mutations).toHaveLength(1);
  const reopened = await openManage(page, sidebar);

  // Blank save button closes the editor without a request.
  await reopened.getByRole('button', { name: 'Rename Alpha Prime', exact: true }).click();
  await reopened.locator('.modal-body input').fill('   ');
  await reopened.getByRole('button', { name: 'Save rename for Alpha Prime', exact: true }).click();
  await expect(reopened.locator('.modal-body input')).toHaveCount(0);
  expect(api.mutations).toHaveLength(1);

  // Duplicate rename keeps the editor open behind the Swal dialog.
  await reopened.getByRole('button', { name: 'Rename Alpha Prime', exact: true }).click();
  await reopened.locator('.modal-body input').fill('Beta');
  await reopened.getByRole('button', { name: 'Save rename for Alpha Prime', exact: true }).click();
  const swal = page.locator('.swal2-popup');
  await expect(swal.getByText('Name already exists', { exact: true })).toBeVisible();
  await expect(swal.getByText('You already have a filter named "Beta".', { exact: true })).toBeVisible();
  await swal.locator('.swal2-confirm').click();
  await expect(page.locator('.swal2-popup')).toHaveCount(0);
  await expect(reopened.locator('.modal-body input')).toHaveValue('Beta');
  await reopened.locator('.modal-body input').press('Escape');
  await expect(page.locator('.modal.show')).toHaveCount(0);
  const afterDuplicate = await openManage(page, sidebar);

  // A non-duplicate failed rename also closes the editor and keeps the old name.
  api.failNext.put = true;
  await afterDuplicate.getByRole('button', { name: 'Rename Alpha Prime', exact: true }).click();
  await afterDuplicate.locator('.modal-body input').fill('Gamma');
  await afterDuplicate.locator('.modal-body input').press('Enter');
  await expect(afterDuplicate.locator('.modal-body input')).toHaveCount(0);
  await expect(page.locator('.swal2-popup')).toHaveCount(0);
  expect(await listNames(page)).toEqual(['Alpha Prime', 'Beta']);
  expect(api.mutations.map(mutation => mutation.path)).toEqual(['/api/v1/saved-filters/alpha', '/api/v1/saved-filters/alpha', '/api/v1/saved-filters/alpha']);
  expect(api.errors).toEqual([]);
});

test('delete asks for confirmation, cancel keeps the filter, reorder works by keyboard and pointer', async ({ page }) => {
  const api = await mockApi(page);
  await page.goto('/transactions');
  const sidebar = desktop(page);
  const modal = await openManage(page, sidebar);
  await modal.getByRole('button', { name: 'Delete Alpha', exact: true }).click();
  const swal = page.locator('.swal2-popup');
  await expect(swal.getByText('Delete Filter', { exact: true })).toBeVisible();
  await expect(swal.locator('strong')).toHaveText('Alpha');
  await swal.locator('.swal2-cancel').click();
  await expect(page.locator('.swal2-popup')).toHaveCount(0);
  expect(await listNames(page)).toEqual(['Alpha', 'Beta']);
  expect(api.mutations).toEqual([]);

  // Keyboard sensor: pick up the first grip, move down, drop. Each key is sent
  // only after the sensor announces the previous step.
  const announcements = page.getByRole('status');
  const grip = manageItem(page, 'Alpha').locator('[title="Drag to reorder"]');
  await grip.focus();
  await page.keyboard.press('Space');
  await expect(announcements).toContainText('Draggable item alpha was moved over droppable area alpha');
  // dnd-kit attaches its own keydown listener in a setTimeout after start; wait
  // one page macrotask so ArrowDown is not sent before that listener exists.
  await page.evaluate(() => new Promise<void>(resolve => setTimeout(resolve, 0)));
  await page.keyboard.press('ArrowDown');
  await expect(announcements).toContainText('Draggable item alpha was moved over droppable area beta');
  await page.keyboard.press('Space');
  await expect(announcements).toContainText('Draggable item alpha was dropped over droppable area beta');
  await expect.poll(() => listNames(page)).toEqual(['Beta', 'Alpha']);
  expect(api.mutations.at(-1)).toEqual({ method: 'PUT', path: '/api/v1/saved-filters/reorder', body: { filterIds: ['beta', 'alpha'] } });
  expect(api.filters.map(filter => filter.id)).toEqual(['beta', 'alpha']);

  // Pointer sensor: drag the first grip onto the second row.
  const from = await manageItem(page, 'Beta').locator('[title="Drag to reorder"]').boundingBox();
  const to = await manageItem(page, 'Alpha').boundingBox();
  if (!from || !to) throw new Error('reorder handles are not visible');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2 + 10, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height - 5, { steps: 10 });
  await page.mouse.up();
  await expect.poll(() => listNames(page)).toEqual(['Alpha', 'Beta']);
  expect(api.mutations.at(-1)).toEqual({ method: 'PUT', path: '/api/v1/saved-filters/reorder', body: { filterIds: ['alpha', 'beta'] } });

  await modal.getByRole('button', { name: 'Delete Beta', exact: true }).click();
  await page.locator('.swal2-popup .swal2-confirm').click();
  await expect.poll(() => listNames(page)).toEqual(['Alpha']);
  expect(api.mutations.at(-1)).toEqual({ method: 'DELETE', path: '/api/v1/saved-filters/beta', body: null });
  expect(api.filters.map(filter => filter.id)).toEqual(['alpha']);
  await modal.getByRole('button', { name: 'Delete Alpha', exact: true }).click();
  await page.locator('.swal2-popup .swal2-confirm').click();
  await expect(modal.getByText('No saved filters.', { exact: true })).toBeVisible();
  await modal.locator('.modal-footer button').click();
  await expect(page.locator('.modal.show')).toHaveCount(0);
  await (await openFilterMenu(sidebar)).getByText('No saved filters yet', { exact: true }).click();
  expect(api.errors).toEqual([]);
});

test('mobile offcanvas keeps save, update and manage flows', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const api = await mockApi(page);
  await page.goto('/transactions');
  await page.getByRole('button', { name: 'Toggle Filters', exact: true }).click();
  const sidebar = page.locator('.offcanvas.show .desktop-filter-sidebar');
  let modal = await openSaveAsNew(page, sidebar);
  await capture(page, 'save-mobile');
  await nameInput(modal).fill('Mobile');
  await saveButton(modal).click();
  await expect(page.locator('.modal.show')).toHaveCount(0);
  await expect(sidebar.locator('.filter-selector-toggle')).toContainText('Mobile');
  modal = await openUpdate(page, sidebar, 'Mobile');
  await capture(page, 'update-mobile');
  await nameInput(modal).fill('Mobile 2');
  await nameInput(modal).press('Enter');
  await expect(page.locator('.modal.show')).toHaveCount(0);
  await expect(sidebar.locator('.filter-selector-toggle')).toContainText('Mobile 2');
  modal = await openManage(page, sidebar);
  await capture(page, 'manage-mobile');
  expect(await listNames(page)).toEqual(['Alpha', 'Beta', 'Mobile 2']);
  await modal.getByRole('button', { name: 'Rename Beta', exact: true }).click();
  await modal.locator('.modal-body input').press('Enter');
  await expect(modal.locator('.modal-body input')).toHaveCount(0);
  await modal.locator('.modal-footer button').click();
  await expect(page.locator('.modal.show')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show Result', exact: true }).click();
  await expect(page.locator('.offcanvas.show')).toHaveCount(0);
  expect(api.mutations.map(mutation => `${mutation.method} ${mutation.path}`)).toEqual([
    'POST /api/v1/saved-filters',
    'PUT /api/v1/saved-filters/created-3',
    'PUT /api/v1/saved-filters/beta',
  ]);
  expect(api.errors).toEqual([]);
});

// Transactions page shell regression (TRX-12-01): the page keeps loading through the
// canonical service/hook paths with read-only fixture data. Optional captures stay
// in ignored cache, not in the commit.
async function blockExternalRequests(page: Page) {
  await page.route(url => url.hostname !== '127.0.0.1', route => route.abort());
}
async function captureShell(page: Page, scene: string) {
  const phase = process.env['TRANSACTIONS_CAPTURE'];
  if (!phase) return;
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const target = scene === 'shell-mobile' ? page.locator('.offcanvas.show') : page;
  await target.screenshot({ path: `node_modules/.cache/transactions-${scene}-${phase}.png`, animations: 'disabled', caret: 'hide' });
}

test('transactions shell loads read-only through canonical paths and keeps desktop sidebar controls', async ({ page }) => {
  const api = await mockApi(page);
  await blockExternalRequests(page);
  await page.goto('/transactions');
  const sidebar = desktop(page);
  await expect(sidebar.locator('.filter-selector-toggle')).toContainText('Select filter');
  await expect(sidebar.locator('#saved-filter-save-btn')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Toggle Filters', exact: true })).toBeHidden();
  await sidebar.getByRole('button', { name: 'Reset all filters', exact: true }).click();
  await expect(sidebar.locator('.filter-selector-toggle')).toContainText('Select filter');
  await captureShell(page, 'shell-desktop');
  expect(api.requests.some(request => request.method === 'GET' && request.path === '/api/v1/transactions')).toBe(true);
  expect(api.requests.filter(request => request.method !== 'GET')).toEqual([]);
  expectNoMutations(api);
});

test('mobile transactions shell opens and closes the filter offcanvas without mutations', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const api = await mockApi(page);
  await blockExternalRequests(page);
  await page.goto('/transactions');
  await expect(desktop(page)).toBeHidden();
  await page.getByRole('button', { name: 'Toggle Filters', exact: true }).click();
  const offcanvas = page.locator('.offcanvas.show');
  const sidebar = offcanvas.locator('.desktop-filter-sidebar');
  await expect(sidebar.locator('.filter-selector-toggle')).toContainText('Select filter');
  await captureShell(page, 'shell-mobile');
  await page.getByRole('button', { name: 'Show Result', exact: true }).click();
  await expect(page.locator('.offcanvas.show')).toHaveCount(0);
  expect(api.requests.some(request => request.method === 'GET' && request.path === '/api/v1/transactions')).toBe(true);
  expect(api.requests.filter(request => request.method !== 'GET')).toEqual([]);
  expectNoMutations(api);
});
