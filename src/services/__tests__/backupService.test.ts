import { backupService } from '../backupService';

jest.mock('@vercel/blob/client', () => ({ put: jest.fn() }));
jest.mock('../api', () => ({ apiClient: {} }));

jest.mock('@/utils/constants', () => ({
  APP_CONFIG: { api: { baseUrl: '/api/v1' } },
}));

const data = {
  accounts: [],
  categories: [],
  categoryBudgets: [],
  debts: [],
  transactions: [],
  transfers: [],
  labels: [],
  transactionLabels: [],
  debtLabels: [],
  savedFilters: [],
};

function backupFile(overrides: Record<string, unknown> = {}) {
  const document = {
    exportVersion: '1.2.0',
    exportDate: '2026-12-21T00:00:00.000Z',
    appVersion: '2.1.1',
    user: {
      email: 'user@example.com',
      settings: { timezone: 'Asia/Jakarta', locale: 'en-US', date_format: 'YYYY-MM-DD', number_format: '1,234.56' },
    },
    data,
    metadata: {
      totalRecords: 2,
      recordCounts: { accounts: 0, categories: 0, categoryBudgets: 0, debts: 0, transactions: 0, transfers: 0, labels: 0, transactionLabels: 0, debtLabels: 0, savedFilters: 0 },
      checksum: '',
      exportedAt: '2026-12-21T00:00:00.000Z',
    },
    ...overrides,
  };
  return new File([JSON.stringify(document)], 'backup.json', { type: 'application/json' });
}

describe('backupService.validateBackupFile', () => {
  test('accepts a structurally valid backup and reports its details', async () => {
    const result = await backupService.validateBackupFile(backupFile());

    expect(result).toEqual({
      valid: true,
      details: {
        fileName: 'backup.json',
        fileSize: expect.any(String),
        exportDate: '2026-12-21T00:00:00.000Z',
        totalRecords: 2,
        user: { email: 'user@example.com' },
        version: '1.2.0',
        compatible: true,
      },
    });
  });

  test('rejects a file without the .json extension before parsing it', async () => {
    const result = await backupService.validateBackupFile(
      new File([JSON.stringify({ foo: 'bar' })], 'backup.txt', { type: 'text/plain' }),
    );

    expect(result).toEqual({ valid: false, error: 'File must be a JSON file (.json extension)' });
  });

  test('rejects malformed JSON', async () => {
    const result = await backupService.validateBackupFile(
      new File(['{not json'], 'backup.json', { type: 'application/json' }),
    );

    expect(result).toEqual({ valid: false, error: 'Invalid JSON format' });
  });

  test('rejects JSON that is not a backup document, naming the first failing field', async () => {
    const result = await backupService.validateBackupFile(
      new File([JSON.stringify({ foo: 'bar' })], 'backup.json', { type: 'application/json' }),
    );

    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/^Invalid backup file: exportVersion/);
  });

  test('rejects a backup that is missing a required collection', async () => {
    const { transactions: _dropped, ...withoutTransactions } = data;
    const result = await backupService.validateBackupFile(backupFile({ data: withoutTransactions }));

    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/^Invalid backup file: data\.transactions/);
  });

  test('rejects a backup from an incompatible major version', async () => {
    const result = await backupService.validateBackupFile(backupFile({ exportVersion: '2.0.0' }));

    expect(result).toEqual({
      valid: false,
      error: 'Backup version 2.0.0 is not compatible with current version',
    });
  });
});
