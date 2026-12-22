import { NextRequest, NextResponse } from 'next/server';
import { GET as exportBackup } from '../../../../app/api/v1/backup/export/route';
import { requireAuth } from '@/lib/auth/middleware';
import { prisma } from '@/lib/db/prisma';

jest.mock('@/lib/db/prisma', () => ({
  prisma: {
    user: { findUnique: jest.fn() },
    account: { findMany: jest.fn() },
    category: { findMany: jest.fn() },
    categoryBudget: { findMany: jest.fn() },
    debt: { findMany: jest.fn() },
    transaction: { findMany: jest.fn() },
    transfer: { findMany: jest.fn() },
    label: { findMany: jest.fn() },
    transactionLabel: { findMany: jest.fn() },
    debtLabel: { findMany: jest.fn() },
    savedFilter: { findMany: jest.fn() },
    $transaction: jest.fn(),
  },
}));
jest.mock('@/lib/auth/middleware', () => ({ requireAuth: jest.fn() }));

const auth = jest.mocked(requireAuth);
const userId = 'user-1';
const createdAt = new Date('2026-12-01T00:00:00.000Z');

function signIn() {
  auth.mockResolvedValue({ user: { user_id: userId, email: 'user@example.com', username: 'user', full_name: null, timezone: 'UTC', has_ai_access: false } });
}

function stubUserData() {
  // The route reads every collection through the interactive transaction client.
  const tx = {
    account: { findMany: jest.fn().mockResolvedValue([
      {
        id: 'acc-1',
        name: 'Cash',
        account_type: 'checking',
        initial_balance: { toString: () => '10.5' },
        icon: 'wallet',
        color: '#112233',
        is_active: true,
        is_included_in_total: true,
        order: 1,
        created_at: createdAt,
        updated_at: createdAt,
      },
    ]) },
    category: { findMany: jest.fn().mockResolvedValue([]) },
    categoryBudget: { findMany: jest.fn().mockResolvedValue([]) },
    debt: { findMany: jest.fn().mockResolvedValue([]) },
    transaction: { findMany: jest.fn().mockResolvedValue([]) },
    transfer: { findMany: jest.fn().mockResolvedValue([]) },
    label: { findMany: jest.fn().mockResolvedValue([]) },
    transactionLabel: { findMany: jest.fn().mockResolvedValue([]) },
    debtLabel: { findMany: jest.fn().mockResolvedValue([]) },
    savedFilter: { findMany: jest.fn().mockResolvedValue([]) },
    user: {
      findUnique: jest.fn().mockResolvedValue({
        email: 'user@example.com',
        username: 'user',
        timezone: 'UTC',
        locale: 'en-US',
        date_format: 'YYYY-MM-DD',
        number_format: '1,234.56',
      }),
    },
  };
  (prisma.$transaction as jest.Mock).mockImplementation(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx));
  return tx;
}

beforeEach(() => {
  jest.resetAllMocks();
  signIn();
});

test('returns the auth error for an unauthenticated request', async () => {
  auth.mockResolvedValue({ error: NextResponse.json({ success: false, error: { code: 'AUTH_REQUIRED' } }, { status: 401 }) });

  const response = await exportBackup(new NextRequest('http://localhost/api/v1/backup/export'));

  expect(response.status).toBe(401);
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test('exports every collection of the signed-in user as a JSON download', async () => {
  const tx = stubUserData();

  const response = await exportBackup(
    new NextRequest('http://localhost/api/v1/backup/export?timestamp=2026-12-21_101500'),
  );
  const body = (await response.json()) as {
    exportVersion: string;
    user: { email: string; settings: Record<string, string> };
    data: Record<string, unknown[]> & { accounts: Array<Record<string, unknown>> };
    metadata: { totalRecords: number; checksum: string; recordCounts: Record<string, number> };
  };
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toContain('application/json');
  expect(response.headers.get('content-disposition')).toContain('2026-12-21_101500');
  expect(tx.account.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { user_id: userId, deleted_at: null } }));
  expect(tx.user.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: userId } }));

  expect(body.exportVersion).toBe('1.2.0');
  expect(body.user.email).toBe('user@example.com');
  expect(body.user.settings).toEqual({
    timezone: 'UTC',
    locale: 'en-US',
    date_format: 'YYYY-MM-DD',
    number_format: '1,234.56',
  });
  expect(Object.keys(body.data).sort()).toEqual([
    'accounts',
    'categories',
    'categoryBudgets',
    'debtLabels',
    'debts',
    'labels',
    'savedFilters',
    'transactionLabels',
    'transactions',
    'transfers',
  ]);
  expect(body.data.accounts[0]).toMatchObject({ id: 'acc-1', name: 'Cash', initial_balance: 10.5, order: 1 });
  expect(body.metadata.totalRecords).toBe(1);
  expect(body.metadata.recordCounts['accounts']).toBe(1);
  expect(body.metadata.checksum).toMatch(/^[0-9a-f]{16}$/);
});

test('returns 404 when the user record disappeared between auth and export', async () => {
  const tx = stubUserData();
  tx.user.findUnique.mockResolvedValue(null);

  const response = await exportBackup(new NextRequest('http://localhost/api/v1/backup/export'));

  expect(response.status).toBe(404);
});
