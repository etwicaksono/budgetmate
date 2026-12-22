import type { BackupRecordCounts, ImportResponse } from '@/types/backup.types';
import { buildImportedRows, buildImportSuccessHtml, buildSkippedBlock } from '../importSummary';

const empty: BackupRecordCounts = {
  accounts: 0, categories: 0, categoryBudgets: 0, debts: 0, transactions: 0,
  transfers: 0, labels: 0, transactionLabels: 0, debtLabels: 0, savedFilters: 0,
};
const zeroRows = '<li>✓ 0 accounts</li><li>✓ 0 categories</li><li>✓ 0 category budgets</li><li>✓ 0 debts</li><li>✓ 0 transactions</li><li>✓ 0 transfers</li><li>✓ 0 labels</li><li>✓ 0 transaction-label links</li><li>✓ 0 debt-label links</li><li>✓ 0 saved filters</li>';
function result(imported = empty): ImportResponse {
  return { success: true, data: { message: 'Import successful', imported } };
}

describe('buildImportedRows', () => {
  test('keeps all ten entities in their original order with zero fallbacks', () => {
    expect(buildImportedRows()).toBe(zeroRows);
    expect(buildImportedRows(empty)).toBe(zeroRows);
  });
  test('uses the imported total without adding the updated subset again', () => {
    const imported = { ...empty, accounts: 3 };
    const updated = { ...empty, accounts: 2 };
    expect(buildImportedRows(imported, updated)).toBe(zeroRows.replace('<li>✓ 0 accounts</li>', '<li>✓ 3 accounts <em>(2 updated)</em></li>'));
    expect(imported.accounts).toBe(3);
    expect(updated.accounts).toBe(2);
  });
  test('includes an updated suffix even when the imported count is zero', () => {
    expect(buildImportedRows(undefined, { ...empty, savedFilters: 4 })).toBe(zeroRows.replace('<li>✓ 0 saved filters</li>', '<li>✓ 0 saved filters <em>(4 updated)</em></li>'));
  });
  test.each([0, -1])('does not show updated suffix for %s', updated => {
    expect(buildImportedRows(empty, { ...empty, accounts: updated })).toBe(zeroRows);
  });
  test('preserves negative totals and does not clamp counts', () => {
    expect(buildImportedRows({ ...empty, debts: -2 })).toContain('<li>✓ -2 debts</li>');
  });
  test('falls back for absent keys without producing undefined text', () => {
    expect(buildImportedRows({ accounts: 7 } as BackupRecordCounts)).toBe(zeroRows.replace('<li>✓ 0 accounts</li>', '<li>✓ 7 accounts</li>'));
  });
});

describe('buildSkippedBlock', () => {
  test('omits the block for missing or zero counts', () => {
    expect(buildSkippedBlock()).toBe('');
    expect(buildSkippedBlock(empty)).toBe('');
  });
  test('totals all supported entities including debt labels and saved filters', () => {
    expect(buildSkippedBlock({ ...empty, accounts: 1, categoryBudgets: 2, debtLabels: 3, savedFilters: 4 })).toBe('<p style="color: #f59e0b; margin-top: 1rem;">⚠️ 10 record(s) were skipped because a referenced account, category or label was missing from the backup.</p>');
  });
  test('uses fallback for absent keys and ignores unrelated properties', () => {
    expect(buildSkippedBlock({ accounts: 2, unrelated: 99 } as unknown as BackupRecordCounts)).toContain('2 record(s)');
  });
  test('preserves the original greater-than-zero guard without clamping', () => {
    expect(buildSkippedBlock({ ...empty, accounts: -2 })).toBe('');
    expect(buildSkippedBlock({ ...empty, accounts: -2, categories: 3 })).toContain('1 record(s)');
  });
});

describe('buildImportSuccessHtml', () => {
  test('preserves the complete original template including whitespace', () => {
    expect(buildImportSuccessHtml(result(), 'merge')).toBe([
      '',
      '          <p><strong>Data merged successfully!</strong></p>',
      '          ',
      '          <ul style="text-align: left; list-style: none; padding: 0;">',
      `            ${zeroRows}`,
      '          </ul>',
      '          ',
      '        ',
    ].join('\n'));
  });
  test('uses restored only for replace mode', () => {
    expect(buildImportSuccessHtml(result(), 'replace')).toContain('Data restored successfully!');
    expect(buildImportSuccessHtml(result(), 'merge')).toContain('Data merged successfully!');
  });
  test('keeps warning, updated counts, then skipped block in the original order', () => {
    const response: ImportResponse = {
      success: true,
      data: { message: '', imported: { ...empty, accounts: 2 }, updated: { ...empty, accounts: 1 }, skipped: { ...empty, labels: 3 }, warning: 'Fixture warning' },
    };
    const html = buildImportSuccessHtml(response, 'merge');
    expect(html).toContain('<p style="color: #f59e0b; margin-bottom: 1rem;">⚠️ Fixture warning</p>');
    expect(html.indexOf('Fixture warning')).toBeLessThan(html.indexOf('<ul'));
    expect(html).toContain('<li>✓ 2 accounts <em>(1 updated)</em></li>');
    expect(html.indexOf('</ul>')).toBeLessThan(html.indexOf('3 record(s) were skipped'));
  });
  test('does not add a warning block for an empty warning', () => {
    const response = result();
    response.data!.warning = '';
    expect(buildImportSuccessHtml(response, 'merge')).not.toContain('margin-bottom: 1rem');
  });
  test('preserves raw warning HTML; sanitization is outside this structural scope', () => {
    const response = result();
    response.data!.warning = '<strong>Fixture warning</strong>';
    expect(buildImportSuccessHtml(response, 'merge')).toContain('⚠️ <strong>Fixture warning</strong>');
  });
  test('keeps zero fallbacks for a response without data, without adding a success guard', () => {
    expect(buildImportSuccessHtml({ success: false }, 'merge')).toContain(zeroRows);
    expect(buildImportSuccessHtml({ success: false }, 'merge')).toContain('Data merged successfully!');
  });
});
