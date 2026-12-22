import type { BackupRecordCounts, ImportMode, ImportResponse } from '@/types/backup.types';

const ENTITY_LABELS: { key: keyof BackupRecordCounts; label: string }[] = [
  { key: 'accounts', label: 'accounts' },
  { key: 'categories', label: 'categories' },
  { key: 'categoryBudgets', label: 'category budgets' },
  { key: 'debts', label: 'debts' },
  { key: 'transactions', label: 'transactions' },
  { key: 'transfers', label: 'transfers' },
  { key: 'labels', label: 'labels' },
  { key: 'transactionLabels', label: 'transaction-label links' },
  { key: 'debtLabels', label: 'debt-label links' },
  { key: 'savedFilters', label: 'saved filters' },
];

export function buildImportedRows(imported?: BackupRecordCounts, updated?: BackupRecordCounts): string {
  return ENTITY_LABELS.map(({ key, label }) => {
    const total = imported?.[key] ?? 0;
    const updatedCount = updated?.[key] ?? 0;
    const suffix = updatedCount > 0 ? ` <em>(${updatedCount} updated)</em>` : '';
    return `<li>✓ ${total} ${label}${suffix}</li>`;
  }).join('');
}

export function buildSkippedBlock(skipped?: BackupRecordCounts): string {
  const skippedTotal = skipped
    ? ENTITY_LABELS.reduce((sum, { key }) => sum + (skipped[key] ?? 0), 0)
    : 0;
  return skippedTotal > 0
    ? `<p style="color: #f59e0b; margin-top: 1rem;">⚠️ ${skippedTotal} record(s) were skipped because a referenced account, category or label was missing from the backup.</p>`
    : '';
}

export function buildImportSuccessHtml(result: ImportResponse, importMode: ImportMode): string {
  const importedRows = buildImportedRows(result.data?.imported, result.data?.updated);
  const skippedBlock = buildSkippedBlock(result.data?.skipped);
  return `
          <p><strong>Data ${importMode === 'replace' ? 'restored' : 'merged'} successfully!</strong></p>
          ${result.data?.warning ? `<p style="color: #f59e0b; margin-bottom: 1rem;">⚠️ ${result.data.warning}</p>` : ''}
          <ul style="text-align: left; list-style: none; padding: 0;">
            ${importedRows}
          </ul>
          ${skippedBlock}
        `;
}
