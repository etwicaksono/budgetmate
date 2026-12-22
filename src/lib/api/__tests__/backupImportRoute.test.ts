import { NextRequest, NextResponse } from 'next/server';

import { POST as importBackup } from '../../../../app/api/v1/backup/import/route';
import { computeChecksum } from '@/lib/api/backupImportChecksum';
import { requireAuth } from '@/lib/auth/middleware';
import { prisma } from '@/lib/db/prisma';

jest.mock('@paralleldrive/cuid2', () => ({ createId: jest.fn() }));
jest.mock('@vercel/blob', () => ({ del: jest.fn(), get: jest.fn() }));
jest.mock('@/lib/db/prisma', () => ({ prisma: { user: { findUnique: jest.fn() } } }));
jest.mock('@/lib/auth/middleware', () => ({ requireAuth: jest.fn() }));

const auth = jest.mocked(requireAuth);
const base = 'http://localhost/api/v1/backup/import';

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

function validBackup(email = 'user@example.com', checksum = computeChecksum(JSON.stringify(data))) {
  return {
    exportVersion: '1.2.0',
    exportDate: '2026-12-21T00:00:00.000Z',
    appVersion: '2.1.1',
    user: {
      email,
      settings: { timezone: 'Asia/Jakarta', locale: 'en-US', date_format: 'YYYY-MM-DD', number_format: '1,234.56' },
    },
    data,
    metadata: {
      totalRecords: 0,
      recordCounts: { accounts: 0, categories: 0, categoryBudgets: 0, debts: 0, transactions: 0, transfers: 0, labels: 0, transactionLabels: 0, debtLabels: 0, savedFilters: 0 },
      checksum,
      exportedAt: '2026-12-21T00:00:00.000Z',
    },
  };
}

function signIn() {
  auth.mockResolvedValue({ user: { user_id: 'user-1', email: 'user@example.com', username: 'user', full_name: null, timezone: 'UTC', has_ai_access: false } });
}

function request(body: unknown, query = '?mode=merge') {
  return new NextRequest(`${base}${query}`, { method: 'POST', body: JSON.stringify(body) });
}

async function errorOf(response: Response) {
  const body = (await response.json()) as { error: string | { code: string; message: string } };
  return typeof body.error === 'string' ? body.error : `${body.error.code}: ${body.error.message}`;
}

beforeEach(() => {
  jest.resetAllMocks();
  signIn();
});

test('returns the auth error for an unauthenticated request', async () => {
  auth.mockResolvedValue({ error: NextResponse.json({ success: false, error: { code: 'AUTH_REQUIRED' } }, { status: 401 }) });

  const response = await importBackup(request(validBackup()));

  expect(response.status).toBe(401);
});

test('rejects an invalid import mode before reading the body', async () => {
  const response = await importBackup(request(validBackup(), '?mode=overwrite'));

  expect(response.status).toBe(400);
  expect(await errorOf(response)).toContain('Invalid import mode');
});

test('returns 400 when the payload is not a valid backup document', async () => {
  const response = await importBackup(request({ foo: 'bar' }));
  const body = (await response.json()) as { error: string; details: unknown };

  expect(response.status).toBe(400);
  expect(body.error).toBe('Invalid backup file format');
  expect(Array.isArray(body.details)).toBe(true);
  expect(prisma.user.findUnique).not.toHaveBeenCalled();
});

test('returns 400 when the body is not JSON', async () => {
  const response = await importBackup(
    new NextRequest(`${base}?mode=merge`, { method: 'POST', body: 'not json' }),
  );

  expect(response.status).toBe(400);
});

test('returns 400 for a backup from an incompatible major version', async () => {
  const response = await importBackup(request({ ...validBackup(), exportVersion: '2.0.0' }));

  expect(response.status).toBe(400);
  expect(await errorOf(response)).toContain('not compatible');
});

test('returns 400 when the checksum does not match the data', async () => {
  const response = await importBackup(request(validBackup('user@example.com', 'deadbeefdeadbeef')));

  expect(response.status).toBe(400);
  expect(await errorOf(response)).toContain('checksum mismatch');
  expect(prisma.user.findUnique).not.toHaveBeenCalled();
});

test('returns 403 when merging a backup that belongs to another account', async () => {
  jest.mocked(prisma.user.findUnique).mockResolvedValue({ email: 'user@example.com' } as never);

  const response = await importBackup(request(validBackup('someone-else@example.com'), '?mode=merge'));

  expect(response.status).toBe(403);
  expect(await errorOf(response)).toContain('Merge mode');
  expect(prisma.user.findUnique).toHaveBeenCalledWith({
    where: { id: 'user-1' },
    select: { email: true },
  });
});
