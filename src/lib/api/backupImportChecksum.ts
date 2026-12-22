/**
 * Checksum and record-count helpers for the backup import route.
 *
 * Pure functions extracted verbatim from `app/api/v1/backup/import/route.ts`.
 */

import crypto from 'crypto';
import type { BackupData } from '@/lib/validation/backupSchemas';

/** sha256 of the raw serialised payload, truncated to 16 hex characters. */
export function computeChecksum(rawDataString: string): string {
  return crypto
    .createHash('sha256')
    .update(rawDataString)
    .digest('hex')
    .substring(0, 16);
}

/**
 * Counts the entity collections of the parsed backup so they can be compared
 * against `metadata.recordCounts` on a checksum mismatch.
 *
 * Key order mirrors the metadata schema order because the route compares the
 * two objects through `JSON.stringify`.
 */
export function buildRecordCounts(backupData: BackupData): Record<string, number> {
  const metadataCounts = backupData.metadata.recordCounts;
  return {
    accounts: backupData.data.accounts.length,
    categories: backupData.data.categories.length,
    categoryBudgets: backupData.data.categoryBudgets.length,
    debts: backupData.data.debts.length,
    transactions: backupData.data.transactions.length,
    transfers: backupData.data.transfers.length,
    labels: backupData.data.labels.length,
    transactionLabels: backupData.data.transactionLabels.length,
    // Only compare debtLabels when the file actually declares it (1.1.0+),
    // otherwise Zod's [] default would fake a mismatch on 1.0.x backups.
    ...(metadataCounts.debtLabels !== undefined
      ? { debtLabels: backupData.data.debtLabels.length }
      : {}),
    // Only compare savedFilters when the file declares it (1.2.0+).
    ...(metadataCounts.savedFilters !== undefined
      ? { savedFilters: backupData.data.savedFilters.length }
      : {}),
  };
}
