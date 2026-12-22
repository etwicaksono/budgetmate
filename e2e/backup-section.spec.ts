import { expect, test, type Page } from '@playwright/test';

// All API calls use local fixtures. No login, live import, database writes or Blob upload.
test.use({ serviceWorkers: 'block', timezoneId: 'UTC', viewport: { width: 1600, height: 1000 } });
const email = 'backup-fixture@example.invalid';
const keys = ['accounts', 'categories', 'categoryBudgets', 'debts', 'transactions', 'transfers', 'labels', 'transactionLabels', 'debtLabels', 'savedFilters'];
const counts = Object.fromEntries(keys.map(key => [key, 0]));
function backup(owner = email) {
  return JSON.stringify({
    exportVersion: '1.2.0', exportDate: '2026-12-21T00:00:00.000Z', appVersion: '2.1.1',
    user: { email: owner, settings: { timezone: 'UTC', locale: 'en-US', date_format: 'YYYY-MM-DD', number_format: '1,234.56' } },
    data: Object.fromEntries(keys.map(key => [key, []])),
    metadata: { totalRecords: 2, recordCounts: counts, checksum: '', exportedAt: '2026-12-21T00:00:00.000Z' },
  });
}
const completed = `data: ${JSON.stringify({ done: true, progress: 100, step: 'savedFilters', result: { ...counts, accounts: 3, transactions: 4 }, updated: { ...counts, accounts: 2 }, skipped: { ...counts, labels: 1, debtLabels: 2 }, warning: 'Fixture warning' })}\n\n`;
interface FakeApi {
  imports: { mode: string | null; body: string | null }[];
  exportFailure: boolean;
  importFailure: boolean;
  stream: string;
  errors: string[];
}
interface BrowserControls {
  pending: Record<string, () => void>;
  gate: boolean;
  send: ((event: Record<string, unknown>) => void) | null;
  finish: (() => void) | null;
}

async function setup(page: Page): Promise<FakeApi> {
  const api: FakeApi = { imports: [], exportFailure: false, importFailure: false, stream: completed, errors: [] };
  page.on('pageerror', error => api.errors.push(error.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') return route.abort();
    return route.fallback();
  });
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    const ok = (data: unknown) => route.fulfill({ json: { success: true, data } });
    if (url.pathname === '/api/v1/auth/me') {
      await ok({ user: { id: 'backup-fixture', email, username: 'backupfixture', full_name: 'Backup Fixture', timezone: 'UTC', has_ai_access: false } });
    } else if (url.pathname === '/api/v1/user/settings') {
      await ok({ locale: 'en-US' });
    } else if (url.pathname === '/api/v1/backup/export') {
      if (api.exportFailure) {
        await route.fulfill({ status: 500, json: { success: false, error: { message: 'Fixture export failure' } } });
      } else {
        await route.fulfill({ contentType: 'application/json', headers: { 'content-disposition': 'attachment; filename="fixture-backup.json"' }, body: backup() });
      }
    } else if (url.pathname === '/api/v1/backup/import') {
      api.imports.push({ mode: url.searchParams.get('mode'), body: route.request().postData() });
      if (api.importFailure) {
        await route.fulfill({ status: 500, json: { success: false, error: { message: 'Fixture import failure' } } });
      } else {
        await route.fulfill({ contentType: 'text/event-stream', body: api.stream });
      }
    } else {
      // Unknown API requests never escape to a live backend.
      await ok([]);
    }
  });
  await page.addInitScript(() => {
    const controls: BrowserControls = { pending: {}, gate: false, send: null, finish: null };
    (window as unknown as { backupControls: BrowserControls }).backupControls = controls;
    const originalText = File.prototype.text;
    File.prototype.text = async function () {
      const text = await originalText.call(this);
      if (this.name.startsWith('slow-')) {
        await new Promise<void>(resolve => { controls.pending[this.name] = resolve; });
      }
      return text;
    };
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (...args) => {
      const response = await originalFetch(...args);
      if (!controls.gate || !String(args[0]).includes('/backup/import?') || !response.ok) return response;
      const completion = await response.text();
      const encoder = new TextEncoder();
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controls.send = event => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
          controls.finish = () => { controller.enqueue(encoder.encode(completion)); controller.close(); };
          controls.send({ progress: 35, step: 'upload' });
        },
      });
      return new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } });
    };
  });
  await page.goto('/settings?section=backup');
  await expect(page.getByRole('heading', { name: 'Backup & Restore', exact: true })).toBeVisible();
  return api;
}
const input = (page: Page) => page.locator('.settings-section-content input[type="file"]');
const dialog = (page: Page) => page.locator('.swal2-popup');
const title = (page: Page) => dialog(page).locator('.swal2-title');
const importButton = (page: Page) => page.getByRole('button', { name: 'Import Data', exact: true });
async function select(page: Page, name = 'backup.json', content = backup()) {
  await input(page).setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(content) });
}
async function clear(page: Page) {
  await page.locator('.border.rounded.p-3.bg-light').getByRole('button').click();
}
async function confirmImport(page: Page, mode: 'merge' | 'replace' = 'merge') {
  await importButton(page).click();
  await expect(title(page)).toHaveText(mode === 'merge' ? 'Merge Data?' : 'Replace All Data?');
  await dialog(page).getByRole('button', { name: 'Yes, Continue', exact: true }).click();
}
async function capture(page: Page, name: string, popup = false) {
  const phase = process.env['BACKUP_CAPTURE'];
  if (!phase) return;
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const target = popup ? dialog(page) : page.locator('.settings-section-content');
  await target.screenshot({ path: `node_modules/.cache/backup-${name}-${phase}.png`, animations: 'disabled', caret: 'hide' });
}
async function releaseFile(page: Page, name: string) {
  await expect.poll(() => page.evaluate(key => Boolean((window as unknown as { backupControls: BrowserControls }).backupControls.pending[key]), name)).toBe(true);
  await page.evaluate(key => (window as unknown as { backupControls: BrowserControls }).backupControls.pending[key]?.(), name);
  // File.text and validation continuations must finish before absence assertions.
  await page.evaluate(() => new Promise<void>(resolve => setTimeout(resolve, 0)));
}

test('export downloads the named JSON, remains busy through the success alert and recovers after failure', async ({ page }) => {
  const api = await setup(page);
  const exportButton = page.getByRole('button', { name: 'Export Data', exact: true });
  const download = page.waitForEvent('download');
  await exportButton.click();
  expect((await download).suggestedFilename()).toBe('fixture-backup.json');
  await expect(title(page)).toHaveText('Export Successful');
  await expect(page.locator('.settings-section-content button').filter({ hasText: 'Exporting...' })).toBeDisabled();
  await dialog(page).getByRole('button', { name: 'OK', exact: true }).click();
  await expect(exportButton).toBeEnabled();
  api.exportFailure = true;
  await exportButton.click();
  await expect(title(page)).toHaveText('Export Failed');
  await expect(dialog(page)).toContainText('Failed to export data. Please try again.');
  await dialog(page).getByRole('button', { name: 'OK', exact: true }).click();
  await expect(exportButton).toBeEnabled();
  expect(api.imports).toEqual([]);
  expect(api.errors).toEqual([]);
});

test('selection validates extension and JSON, shows the original preview, and clears the input', async ({ page }) => {
  const api = await setup(page);
  await expect(page.getByRole('radio', { name: 'Merge (Keep existing data, add imported)', exact: true })).toBeChecked();
  await capture(page, 'initial-desktop');
  await select(page, 'backup.txt');
  await expect(title(page)).toHaveText('Invalid File');
  await expect(dialog(page)).toContainText('File must be a JSON file (.json extension)');
  await dialog(page).getByRole('button', { name: 'OK', exact: true }).click();
  await expect(importButton(page)).toHaveCount(0);
  await clear(page);
  await select(page, 'broken.json', '{');
  await expect(title(page)).toHaveText('Invalid File');
  await expect(dialog(page)).toContainText('Invalid JSON format');
  await dialog(page).getByRole('button', { name: 'OK', exact: true }).click();
  await clear(page);
  await select(page);
  await expect(page.getByText('✓ Valid backup file (v1.2.0)', { exact: true })).toBeVisible();
  await expect(page.getByText(`2 records • User: ${email}`, { exact: true })).toBeVisible();
  await expect(importButton(page)).toBeEnabled();
  await capture(page, 'valid-desktop');
  await clear(page);
  await expect(input(page)).toHaveValue('');
  await expect(importButton(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Select Backup File' })).toBeVisible();
  expect(api.imports).toEqual([]);
  expect(api.errors).toEqual([]);
});

test('late validation cannot overwrite newer selection or a cleared file', async ({ page }) => {
  const api = await setup(page);
  await select(page, 'slow-invalid.json', '{');
  await select(page, 'new-valid.json');
  await expect(importButton(page)).toBeVisible();
  await releaseFile(page, 'slow-invalid.json');
  await expect(page.getByText('new-valid.json', { exact: true })).toBeVisible();
  await expect(importButton(page)).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await select(page, 'slow-valid.json');
  await select(page, 'new-invalid.json', '{');
  await expect(title(page)).toHaveText('Invalid File');
  await dialog(page).getByRole('button', { name: 'OK', exact: true }).click();
  await releaseFile(page, 'slow-valid.json');
  await expect(page.getByText('new-invalid.json', { exact: true })).toBeVisible();
  await expect(importButton(page)).toHaveCount(0);
  await select(page, 'slow-cleared.json');
  await clear(page);
  await releaseFile(page, 'slow-cleared.json');
  await expect(page.getByRole('button', { name: 'Select Backup File' })).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  expect(api.imports).toEqual([]);
  expect(api.errors).toEqual([]);
});

test('merge cancellation makes no request; success shows counts, warning and skipped records, dismissal resets without redirect', async ({ page }) => {
  const api = await setup(page);
  await select(page);
  await importButton(page).click();
  await expect(title(page)).toHaveText('Merge Data?');
  await capture(page, 'merge-confirm-desktop', true);
  await dialog(page).getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(api.imports).toEqual([]);
  await expect(importButton(page)).toBeEnabled();
  await confirmImport(page);
  await expect(title(page)).toHaveText('Import Successful');
  await expect(dialog(page)).toContainText('Data merged successfully!');
  await expect(dialog(page)).toContainText('3 accounts (2 updated)');
  await expect(dialog(page)).toContainText('4 transactions');
  await expect(dialog(page)).toContainText('0 saved filters');
  await expect(dialog(page)).toContainText('Fixture warning');
  await expect(dialog(page)).toContainText('3 record(s) were skipped');
  await capture(page, 'success-desktop', true);
  expect(api.imports).toEqual([{ mode: 'merge', body: backup() }]);
  await expect(input(page)).toBeDisabled();
  await dialog(page).getByRole('button', { name: 'Go to Dashboard', exact: true }).press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(input(page)).toBeEnabled();
  await expect(input(page)).toHaveValue('');
  await expect(importButton(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/settings\?section=backup$/);
  expect(api.errors).toEqual([]);
});

test('cross-account merge is blocked; replace requires both confirmations and redirects only after success confirmation', async ({ page }) => {
  const api = await setup(page);
  const other = 'another-fixture@example.invalid';
  await select(page, 'other.json', backup(other));
  await importButton(page).click();
  await expect(title(page)).toHaveText('Merge Not Allowed');
  await expect(dialog(page)).toContainText(other);
  await dialog(page).getByRole('button', { name: 'OK', exact: true }).click();
  expect(api.imports).toEqual([]);
  await page.getByRole('radio', { name: 'Replace (Delete all existing data)', exact: true }).check();
  await importButton(page).click();
  await expect(title(page)).toHaveText('Different Account Detected');
  await dialog(page).getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(api.imports).toEqual([]);
  await importButton(page).click();
  await dialog(page).getByRole('button', { name: 'Yes, Replace All Data', exact: true }).click();
  await expect(title(page)).toHaveText('Replace All Data?');
  await dialog(page).getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(api.imports).toEqual([]);
  await importButton(page).click();
  await dialog(page).getByRole('button', { name: 'Yes, Replace All Data', exact: true }).click();
  await expect(title(page)).toHaveText('Replace All Data?');
  await dialog(page).getByRole('button', { name: 'Yes, Continue', exact: true }).click();
  await expect(title(page)).toHaveText('Import Successful');
  await expect(dialog(page)).toContainText('Data restored successfully!');
  await expect(page).toHaveURL(/\/settings\?section=backup$/);
  expect(api.imports).toEqual([{ mode: 'replace', body: backup(other) }]);
  await dialog(page).getByRole('button', { name: 'Go to Dashboard', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(api.errors).toEqual([]);
});

test('progress tracks upload/import, locks controls, and a failed stream resets busy state while retaining the file for retry', async ({ page }) => {
  const api = await setup(page);
  await select(page);
  await page.evaluate(() => { (window as unknown as { backupControls: BrowserControls }).backupControls.gate = true; });
  await confirmImport(page);
  await expect(page.getByText('Uploading your backup... Please do not close this window.', { exact: true })).toBeVisible();
  await expect(page.locator('.settings-section-content .progress-bar')).toHaveAttribute('aria-valuenow', '35');
  await expect(input(page)).toBeDisabled();
  await expect(page.getByRole('radio').first()).toBeDisabled();
  await expect(importButton(page)).toHaveCount(0);
  await expect(page.locator('.border.rounded.p-3.bg-light button')).toHaveCount(0);
  await page.evaluate(() => (window as unknown as { backupControls: BrowserControls }).backupControls.send?.({ progress: 60, step: 'transactions' }));
  await expect(page.locator('.settings-section-content .progress-bar')).toHaveAttribute('aria-valuenow', '60');
  await expect(page.getByText('Importing your data... Please do not close this window.', { exact: true })).toBeVisible();
  await page.evaluate(() => (window as unknown as { backupControls: BrowserControls }).backupControls.finish?.());
  await expect(title(page)).toHaveText('Import Successful');
  await dialog(page).getByRole('button', { name: 'Go to Dashboard', exact: true }).press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(input(page)).toBeEnabled();
  await page.evaluate(() => { (window as unknown as { backupControls: BrowserControls }).backupControls.gate = false; });
  await select(page);
  api.stream = `data: ${JSON.stringify({ error: true, message: 'Fixture stream failure', progress: 70, step: 'accounts' })}\n\n`;
  await confirmImport(page);
  await expect(title(page)).toHaveText('Import Failed');
  await expect(dialog(page)).toContainText('Fixture stream failure');
  await expect(page.locator('.settings-section-content .progress-bar')).toHaveAttribute('aria-valuenow', '0');
  await expect(input(page)).toBeDisabled();
  await dialog(page).getByRole('button', { name: 'OK', exact: true }).click();
  await expect(input(page)).toBeEnabled();
  await expect(importButton(page)).toBeEnabled();
  await expect(page.getByText('backup.json', { exact: true })).toBeVisible();
  api.stream = completed;
  await confirmImport(page);
  await expect(title(page)).toHaveText('Import Successful');
  await dialog(page).getByRole('button', { name: 'Go to Dashboard', exact: true }).press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(input(page)).toHaveValue('');
  expect(api.imports).toHaveLength(3);
  expect(api.errors).toEqual([]);
});

test('HTTP rejection and a stream without result show errors without redirect or clearing the file', async ({ page }) => {
  const api = await setup(page);
  await select(page);
  api.importFailure = true;
  await confirmImport(page);
  await expect(title(page)).toHaveText('Import Failed');
  await expect(dialog(page)).toContainText('Fixture import failure');
  await dialog(page).getByRole('button', { name: 'OK', exact: true }).click();
  await expect(importButton(page)).toBeEnabled();
  api.importFailure = false;
  api.stream = 'data: {"progress":80,"step":"accounts"}\n\n';
  await confirmImport(page);
  await expect(title(page)).toHaveText('Import Failed');
  await expect(dialog(page)).toContainText('Import completed but no result received');
  await dialog(page).getByRole('button', { name: 'OK', exact: true }).click();
  await expect(importButton(page)).toBeEnabled();
  await expect(page).toHaveURL(/\/settings\?section=backup$/);
  expect(api.imports).toHaveLength(2);
  expect(api.errors).toEqual([]);
});

test('mobile retains the preview, replace warning and confirmation flow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const api = await setup(page);
  await capture(page, 'initial-mobile');
  await select(page);
  await expect(importButton(page)).toBeVisible();
  await page.getByRole('radio', { name: 'Replace (Delete all existing data)', exact: true }).check();
  await expect(page.getByText('Replace mode will permanently delete all your existing data before importing.', { exact: false })).toBeVisible();
  await capture(page, 'replace-mobile');
  await importButton(page).click();
  await expect(title(page)).toHaveText('Replace All Data?');
  await capture(page, 'replace-confirm-mobile', true);
  await dialog(page).getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(importButton(page)).toBeEnabled();
  await clear(page);
  await expect(page.getByRole('radio', { name: 'Replace (Delete all existing data)', exact: true })).toBeChecked();
  expect(api.imports).toEqual([]);
  expect(api.errors).toEqual([]);
});
