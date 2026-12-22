/**
 * Transfer route handler tests (list / create / update / delete).
 *
 * Prisma and requireAuth are mocked: these verify the orchestration inside the
 * route handlers (auth wiring, validation, ownership scoping, the queries issued,
 * and the response shape). They do NOT run against a real database, so Prisma
 * query semantics and constraints are not exercised here.
 */
import { NextRequest, NextResponse } from 'next/server';

import { GET as listTransfers, POST as createTransfer } from '../../../../app/api/v1/transfers/route';
import {
  DELETE as deleteTransfer,
  GET as getTransfer,
  PUT as updateTransfer,
} from '../../../../app/api/v1/transfers/[id]/route';
import { requireAuth } from '@/lib/auth/middleware';
import { prisma } from '@/lib/db/prisma';

jest.mock('@/lib/db/prisma', () => ({
  prisma: {
    transfer: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    account: { findFirst: jest.fn(), findMany: jest.fn(), findUnique: jest.fn() },
    transaction: { findMany: jest.fn(), create: jest.fn(), update: jest.fn(), deleteMany: jest.fn() },
    $transaction: jest.fn(),
  },
}));
jest.mock('@/lib/auth/middleware', () => ({ requireAuth: jest.fn() }));

const auth = jest.mocked(requireAuth);
const userId = 'user-1';
const base = 'http://localhost/api/v1/transfers';
const unauthorized = NextResponse.json(
  { success: false, error: { code: 'AUTH_REQUIRED', message: 'Authentication required' } },
  { status: 401 },
);

// Matches what Prisma returns for a Decimal column.
const decimal = (value: number) => ({ toNumber: () => value });
const iso = '2026-12-01T00:00:00.000Z';
const created = new Date(iso);

function transferRow(id: string, from: string, to: string, amount = 250) {
  return {
    id,
    user_id: userId,
    date: created,
    from_account: from,
    to_account: to,
    amount: decimal(amount),
    description: `Transfer ${id}`,
    created_at: created,
    updated_at: created,
    created_by: userId,
    updated_by: userId,
  };
}

function accountRow(id: string) {
  return { id, name: `Account ${id}`, icon: 'wallet', color: '#112233' };
}

function signIn() {
  auth.mockResolvedValue({ user: { user_id: userId, email: 'u@example.com', username: 'u', full_name: null, timezone: 'UTC', has_ai_access: false } });
}

function writeRequest(method: string, body: unknown) {
  return new NextRequest(base, { method, body: JSON.stringify(body) });
}

function idRequest(method: string, body?: unknown) {
  return new NextRequest(`${base}/transfer-1`, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

// Route context for the dynamic [id] segment.
const context = { params: { id: 'transfer-1' } };

function runInTransaction() {
  const tx = {
    transfer: { create: jest.fn(), update: jest.fn(), delete: jest.fn() },
    transaction: { create: jest.fn(), update: jest.fn(), deleteMany: jest.fn() },
  };
  (prisma.$transaction as jest.Mock).mockImplementation(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx));
  return tx;
}

beforeEach(() => {
  jest.resetAllMocks();
  signIn();
});

describe('GET /api/v1/transfers', () => {
  test('returns the auth error when the request is unauthenticated', async () => {
    auth.mockResolvedValue({ error: unauthorized });

    const response = await listTransfers(new NextRequest(base));

    expect(response.status).toBe(401);
    expect(prisma.transfer.findMany).not.toHaveBeenCalled();
  });

  test('hydrates accounts and legs with a fixed number of queries regardless of row count', async () => {
    const rows = Array.from({ length: 40 }, (_, i) => transferRow(`t${i}`, i % 2 ? 'acc-a' : 'acc-b', 'acc-c'));
    jest.mocked(prisma.transfer.findMany).mockResolvedValue(rows as never[]);
    jest.mocked(prisma.transfer.count).mockResolvedValue(40);
    jest.mocked(prisma.account.findMany).mockResolvedValue([accountRow('acc-a'), accountRow('acc-b')] as never[]);
    jest.mocked(prisma.transaction.findMany).mockResolvedValue([
      { id: 'leg-1', type: 'transfer_out', account_id: 'acc-a' },
      { id: 'leg-2', type: 'transfer_in', account_id: 'acc-c' },
    ] as never[]);

    const response = await listTransfers(new NextRequest(`${base}?page=1&limit=50`));

    expect(response.status).toBe(200);
    // list + count + one batched account lookup + one batched leg lookup
    expect(prisma.transfer.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.transfer.count).toHaveBeenCalledTimes(1);
    expect(prisma.account.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.transaction.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.account.findUnique).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test('scopes the lookup to the user and the legs to live rows of the listed transfers', async () => {
    jest.mocked(prisma.transfer.findMany).mockResolvedValue([transferRow('t1', 'acc-a', 'acc-b')] as never[]);
    jest.mocked(prisma.transfer.count).mockResolvedValue(1);
    jest.mocked(prisma.account.findMany).mockResolvedValue([] as never[]);
    jest.mocked(prisma.transaction.findMany).mockResolvedValue([] as never[]);

    await listTransfers(
      new NextRequest(`${base}?from_account=acc-a&to_account=acc-b&start_date=2026-01-01&end_date=2026-12-31&limit=10`),
    );

    const listArgs = jest.mocked(prisma.transfer.findMany).mock.calls[0]?.[0];
    expect(listArgs?.where).toEqual({
      user_id: userId,
      from_account: 'acc-a',
      to_account: 'acc-b',
      date: { gte: new Date('2026-01-01'), lte: new Date('2026-12-31') },
    });
    expect(listArgs?.take).toBe(10);
    expect(jest.mocked(prisma.transfer.count).mock.calls[0]?.[0]?.where).toEqual(listArgs?.where);
    expect(jest.mocked(prisma.account.findMany).mock.calls[0]?.[0]?.where).toEqual({
      id: { in: ['acc-a', 'acc-b'] },
      user_id: userId,
    });
    expect(jest.mocked(prisma.transaction.findMany).mock.calls[0]?.[0]?.where).toEqual({
      transfer_id: { in: ['t1'] },
      user_id: userId,
      deleted_at: null,
    });
  });

  test('keeps the response shape, pagination meta, row order, and null for missing accounts', async () => {
    jest.mocked(prisma.transfer.findMany).mockResolvedValue([
      transferRow('t1', 'acc-a', 'acc-gone', 12.5),
      transferRow('t2', 'acc-b', 'acc-a', 30),
    ] as never[]);
    jest.mocked(prisma.transfer.count).mockResolvedValue(15);
    jest.mocked(prisma.account.findMany).mockResolvedValue([accountRow('acc-a'), accountRow('acc-b')] as never[]);
    jest.mocked(prisma.transaction.findMany).mockResolvedValue([
      { id: 'leg-2', type: 'transfer_out', account_id: 'acc-b', transfer_id: 't2' },
      { id: 'leg-1', type: 'transfer_in', account_id: 'acc-a', transfer_id: 't1' },
    ] as never[]);

    const response = await listTransfers(new NextRequest(`${base}?page=2&limit=10`));
    const body = (await response.json()) as {
      success: boolean;
      data: Array<Record<string, unknown>>;
      meta: Record<string, unknown>;
    };

    expect(body.success).toBe(true);
    expect(body.data).toHaveLength(2);
    expect(body.data[0]).toMatchObject({
      id: 't1',
      from_account_id: 'acc-a',
      from_account: { id: 'acc-a', name: 'Account acc-a', icon: 'wallet', color: '#112233' },
      to_account_id: 'acc-gone',
      to_account: null,
      amount: 12.5,
      transactions: [{ id: 'leg-1', type: 'transfer_in', account_id: 'acc-a' }],
    });
    expect(body.data[1]).toMatchObject({
      id: 't2',
      amount: 30,
      transactions: [{ id: 'leg-2', type: 'transfer_out', account_id: 'acc-b' }],
    });
    expect(Object.keys(body.data[0] ?? {})).toEqual([
      'id',
      'date',
      'from_account_id',
      'from_account',
      'to_account_id',
      'to_account',
      'amount',
      'description',
      'transactions',
      'created_at',
      'updated_at',
    ]);
    expect(body.meta).toEqual({ total: 15, page: 2, limit: 10, totalPages: 2, hasNext: false, hasPrev: true });
  });

  test('returns an empty page without hydration lookups', async () => {
    jest.mocked(prisma.transfer.findMany).mockResolvedValue([] as never[]);
    jest.mocked(prisma.transfer.count).mockResolvedValue(0);

    const response = await listTransfers(new NextRequest(base));
    const body = (await response.json()) as { data: unknown[]; meta: { total: number } };

    expect(response.status).toBe(200);
    expect(body.data).toEqual([]);
    expect(body.meta.total).toBe(0);
    expect(prisma.account.findMany).not.toHaveBeenCalled();
    expect(prisma.transaction.findMany).not.toHaveBeenCalled();
  });
});

describe('POST /api/v1/transfers', () => {
  const valid = {
    date: '2026-12-01T00:00:00.000Z',
    from_account_id: 'accbbbbbbb1',
    to_account_id: 'accbbbbbbb2',
    amount: 100,
    description: 'Rent',
  };

  test('returns 400 with field errors when the payload is invalid', async () => {
    const response = await createTransfer(writeRequest('POST', { ...valid, amount: -1 }));

    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe('VALIDATION_ERROR');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test('returns 400 when source and destination are the same account', async () => {
    const response = await createTransfer(writeRequest('POST', { ...valid, to_account_id: valid.from_account_id }));

    expect(response.status).toBe(400);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test('returns 404 when the destination account is missing or inactive', async () => {
    jest.mocked(prisma.account.findFirst)
      .mockResolvedValueOnce({ id: valid.from_account_id, name: 'Cash' } as never)
      .mockResolvedValueOnce(null);

    const response = await createTransfer(writeRequest('POST', valid));

    expect(response.status).toBe(404);
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe('INVALID_TO_ACCOUNT');
  });

  test('creates the transfer and its two legs inside one transaction', async () => {
    jest.mocked(prisma.account.findFirst)
      .mockResolvedValueOnce({ id: valid.from_account_id, name: 'Cash' } as never)
      .mockResolvedValueOnce({ id: valid.to_account_id, name: 'Bank' } as never);
    const tx = runInTransaction();
    tx.transfer.create.mockResolvedValue(transferRow('t1', valid.from_account_id, valid.to_account_id, 100) as never);
    jest.mocked(prisma.transfer.findUnique).mockResolvedValue(
      transferRow('t1', valid.from_account_id, valid.to_account_id, 100) as never,
    );
    jest.mocked(prisma.account.findUnique)
      .mockResolvedValueOnce(accountRow(valid.from_account_id) as never)
      .mockResolvedValueOnce(accountRow(valid.to_account_id) as never);
    jest.mocked(prisma.transaction.findMany).mockResolvedValue([
      { id: 'leg-1', type: 'transfer_out', amount: decimal(-100), account_id: valid.from_account_id },
      { id: 'leg-2', type: 'transfer_in', amount: decimal(100), account_id: valid.to_account_id },
    ] as never[]);

    const response = await createTransfer(writeRequest('POST', valid));
    const body = (await response.json()) as { data: { id: string; amount: number; transactions: unknown[] } };

    expect(response.status).toBe(201);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.transfer.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ user_id: userId, amount: 100 }) }),
    );
    expect(tx.transaction.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({ type: 'transfer_out', amount: -100, account_id: valid.from_account_id }),
      }),
    );
    expect(tx.transaction.create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({ type: 'transfer_in', amount: 100, account_id: valid.to_account_id }),
      }),
    );
    expect(body.data).toMatchObject({ id: 't1', amount: 100 });
    expect(body.data.transactions).toHaveLength(2);
  });
});

describe('GET /api/v1/transfers/[id]', () => {
  test('returns 404 when the transfer belongs to another user', async () => {
    jest.mocked(prisma.transfer.findFirst).mockResolvedValue(null);

    const response = await getTransfer(idRequest('GET'), context);

    expect(response.status).toBe(404);
    expect(jest.mocked(prisma.transfer.findFirst).mock.calls[0]?.[0]?.where).toEqual({ id: 'transfer-1', user_id: userId });
  });

  test('returns the transfer with its accounts and live legs', async () => {
    jest.mocked(prisma.transfer.findFirst).mockResolvedValue(transferRow('transfer-1', 'acc-a', 'acc-b') as never);
    jest.mocked(prisma.account.findUnique)
      .mockResolvedValueOnce(accountRow('acc-a') as never)
      .mockResolvedValueOnce(accountRow('acc-b') as never);
    jest.mocked(prisma.transaction.findMany).mockResolvedValue([
      { id: 'leg-1', type: 'transfer_out', amount: -250, account_id: 'acc-a', created_at: iso },
    ] as never[]);

    const response = await getTransfer(idRequest('GET'), context);
    const body = (await response.json()) as { data: { amount: number; transactions: Array<{ amount: number }> } };

    expect(response.status).toBe(200);
    expect(jest.mocked(prisma.transaction.findMany).mock.calls[0]?.[0]?.where).toEqual({
      transfer_id: 'transfer-1',
      deleted_at: null,
    });
    expect(body.data.amount).toBe(250);
    expect(body.data.transactions).toEqual([
      { id: 'leg-1', type: 'transfer_out', amount: -250, account_id: 'acc-a', created_at: iso },
    ]);
  });
});

describe('PUT /api/v1/transfers/[id]', () => {
  const existing = () => transferRow('transfer-1', 'acc-a', 'acc-b', 250);

  function loadExisting() {
    jest.mocked(prisma.transfer.findFirst).mockResolvedValue(existing() as never);
    jest.mocked(prisma.transaction.findMany).mockResolvedValue([
      { id: 'leg-1', type: 'transfer_out', amount: decimal(-250), account_id: 'acc-a' },
      { id: 'leg-2', type: 'transfer_in', amount: decimal(250), account_id: 'acc-b' },
    ] as never[]);
  }

  test('returns 400 (not 500) for a negative amount', async () => {
    const response = await updateTransfer(idRequest('PUT', { amount: -5 }), context);

    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe('VALIDATION_ERROR');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test('returns 400 for a malformed date or account ID', async () => {
    await expect(updateTransfer(idRequest('PUT', { date: 'not-a-date' }), context)).resolves.toMatchObject({ status: 400 });
    await expect(updateTransfer(idRequest('PUT', { to_account_id: '' }), context)).resolves.toMatchObject({ status: 400 });
    await expect(updateTransfer(idRequest('PUT', { from_account_id: 'UPPER' }), context)).resolves.toMatchObject({ status: 400 });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test('returns 404 when the transfer belongs to another user', async () => {
    jest.mocked(prisma.transfer.findFirst).mockResolvedValue(null);

    const response = await updateTransfer(idRequest('PUT', { amount: 10 }), context);

    expect(response.status).toBe(404);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test('rejects moving a transfer onto the same account', async () => {
    loadExisting();

    const response = await updateTransfer(idRequest('PUT', { to_account_id: 'acc-a' }), context);

    expect(response.status).toBe(400);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test('updates the transfer and rewrites both legs with the final values', async () => {
    loadExisting();
    const tx = runInTransaction();
    tx.transfer.update.mockResolvedValue(transferRow('transfer-1', 'acc-a', 'acc-c', 75) as never);
    jest.mocked(prisma.transfer.findFirst)
      .mockResolvedValueOnce(existing() as never)
      .mockResolvedValueOnce(transferRow('transfer-1', 'acc-a', 'acc-c', 75) as never);
    jest.mocked(prisma.account.findMany).mockResolvedValue([accountRow('acc-c'), accountRow('acc-a')] as never[]);
    jest.mocked(prisma.account.findUnique)
      .mockResolvedValueOnce(accountRow('acc-a') as never)
      .mockResolvedValueOnce(accountRow('acc-c') as never);

    const response = await updateTransfer(
      idRequest('PUT', { to_account_id: 'acccccccc3', amount: 75, date: '2026-12-05T00:00:00.000Z' }),
      context,
    );

    expect(response.status).toBe(200);
    expect(jest.mocked(prisma.account.findMany).mock.calls[0]?.[0]?.where).toEqual({
      id: { in: ['acc-a', 'acccccccc3'] },
      user_id: userId,
      deleted_at: null,
    });
    expect(tx.transaction.update).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ data: expect.objectContaining({ amount: -75, account_id: 'acc-a' }) }),
    );
    expect(tx.transaction.update).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ data: expect.objectContaining({ amount: 75, account_id: 'acccccccc3' }) }),
    );
  });
});

describe('DELETE /api/v1/transfers/[id]', () => {
  test('returns 404 when the transfer belongs to another user', async () => {
    jest.mocked(prisma.transfer.findFirst).mockResolvedValue(null);

    const response = await deleteTransfer(idRequest('DELETE'), context);

    expect(response.status).toBe(404);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test('deletes the legs and the transfer inside one transaction', async () => {
    jest.mocked(prisma.transfer.findFirst).mockResolvedValue(transferRow('transfer-1', 'acc-a', 'acc-b') as never);
    const tx = runInTransaction();

    const response = await deleteTransfer(idRequest('DELETE'), context);

    expect(response.status).toBe(200);
    expect(tx.transaction.deleteMany).toHaveBeenCalledWith({ where: { transfer_id: 'transfer-1' } });
    expect(tx.transfer.delete).toHaveBeenCalledWith({ where: { id: 'transfer-1' } });
  });
});
