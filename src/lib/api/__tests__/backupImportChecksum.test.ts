import crypto from 'crypto';
import type { BackupData } from '@/lib/validation/backupSchemas';
import { buildRecordCounts, computeChecksum } from '../backupImportChecksum';

const sha256Prefix16 = (input: string) =>
  crypto.createHash('sha256').update(input).digest('hex').substring(0, 16);

const makeBackupData = (overrides: {
  debtLabelsInMetadata?: boolean;
  savedFiltersInMetadata?: boolean;
} = {}): BackupData => {
  const recordCounts: BackupData['metadata']['recordCounts'] = {
    accounts: 1,
    categories: 2,
    categoryBudgets: 0,
    debts: 0,
    transactions: 0,
    transfers: 0,
    labels: 0,
    transactionLabels: 0,
  };
  if (overrides.debtLabelsInMetadata) recordCounts.debtLabels = 0;
  if (overrides.savedFiltersInMetadata) recordCounts.savedFilters = 0;

  return {
    exportVersion: '1.0.0',
    exportDate: '2026-01-01T00:00:00.000Z',
    appVersion: '1.0.0',
    user: {
      email: 'user@example.com',
      settings: { timezone: 'UTC', locale: 'en', date_format: 'YYYY-MM-DD', number_format: 'en-US' },
    },
    data: {
      accounts: [
        {
          id: 'acc_1',
          name: 'Cash',
          account_type: 'CASH' as never,
          initial_balance: 0,
          icon: 'wallet',
          color: '#FFFFFF',
          is_active: true,
          is_included_in_total: true,
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
        },
      ],
      categories: [
        { id: 'cat_1' } as never,
        { id: 'cat_2' } as never,
      ],
      categoryBudgets: [],
      debts: [],
      transactions: [],
      transfers: [],
      labels: [],
      transactionLabels: [],
      // Zod fills [] for 1.0.x backups; the fixture mirrors that parsed shape.
      debtLabels: [],
      savedFilters: [],
    },
    metadata: {
      totalRecords: 3,
      checksum: 'abc',
      recordCounts,
    },
  };
};

describe('computeChecksum', () => {
  it('matches the first 16 hex characters of the sha256 of the input', () => {
    const input = JSON.stringify({ accounts: [{ id: 'a' }], hello: 'world' });
    expect(computeChecksum(input)).toBe(sha256Prefix16(input));
  });

  it('is 16 lowercase hex characters', () => {
    expect(computeChecksum('')).toMatch(/^[0-9a-f]{16}$/);
  });

  it('changes when the serialized payload changes', () => {
    expect(computeChecksum('{"a":1}')).not.toBe(computeChecksum('{"a":2}'));
  });
});

describe('buildRecordCounts', () => {
  it('counts every always-present entity collection', () => {
    const counts = buildRecordCounts(makeBackupData());
    expect(counts['accounts']).toBe(1);
    expect(counts['categories']).toBe(2);
    expect(counts['transactionLabels']).toBe(0);
  });

  it('includes debtLabels and savedFilters when metadata declares them (1.2.0+)', () => {
    const counts = buildRecordCounts(
      makeBackupData({ debtLabelsInMetadata: true, savedFiltersInMetadata: true })
    );
    expect(counts).toHaveProperty('debtLabels', 0);
    expect(counts).toHaveProperty('savedFilters', 0);
  });

  it('omits debtLabels and savedFilters when metadata does not declare them (1.0.x)', () => {
    const counts = buildRecordCounts(makeBackupData());
    expect(counts).not.toHaveProperty('debtLabels');
    expect(counts).not.toHaveProperty('savedFilters');
  });

  it('includes only debtLabels when just that one is declared (1.1.x)', () => {
    const counts = buildRecordCounts(makeBackupData({ debtLabelsInMetadata: true }));
    expect(counts).toHaveProperty('debtLabels', 0);
    expect(counts).not.toHaveProperty('savedFilters');
  });

  it('serialises in the metadata recordCounts key order (used for a JSON equality check)', () => {
    const counts = buildRecordCounts(
      makeBackupData({ debtLabelsInMetadata: true, savedFiltersInMetadata: true })
    );
    expect(JSON.stringify(counts)).toBe(
      JSON.stringify({
        accounts: 1,
        categories: 2,
        categoryBudgets: 0,
        debts: 0,
        transactions: 0,
        transfers: 0,
        labels: 0,
        transactionLabels: 0,
        debtLabels: 0,
        savedFilters: 0,
      })
    );
  });
});
