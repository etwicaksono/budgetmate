import { del, get } from '@vercel/blob';
import { getPayloadFromClientToken } from '@vercel/blob/client';
import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { POST as importBackup } from '../../../../app/api/v1/backup/import/route';
import { POST as issueUpload } from '../../../../app/api/v1/backup/import/upload/route';
import { requireAuth } from '@/lib/auth/middleware';
import { prisma } from '@/lib/db/prisma';
import * as backupStorage from '@/lib/backupStorage/storage.server';
import { BACKUP_MAX_BYTES } from '../backupUploadLimits';

jest.mock('@vercel/blob', () => ({ del: jest.fn(), get: jest.fn() }));
jest.mock('@paralleldrive/cuid2', () => ({ createId: jest.fn() }));
jest.mock('@/lib/auth/middleware', () => ({ requireAuth: jest.fn() }));
jest.mock('@/lib/db/prisma', () => ({ prisma: { user: { findUnique: jest.fn() }, $transaction: jest.fn() } }));

const storageToken = 'vercel_blob_rw_teststore_synthetic';
const uploadId = '3dbaa368-84b6-4480-8ebb-2824f217afb1';
const auth = jest.mocked(requireAuth);
const findUser = jest.mocked(prisma.user.findUnique);
const getBlob = jest.mocked(get);
const deleteBlob = jest.mocked(del);
const base = 'http://localhost/api/v1/backup/import';

function request(query = '?mode=merge', body?: string) {
  return new NextRequest(base + query, { method: 'POST', ...(body === undefined ? {} : { body }) });
}

function signIn(userId: string) {
  auth.mockResolvedValue({ user: { user_id: userId, username: 'test', email: 'test@example.com', full_name: null, timezone: 'UTC', has_ai_access: false } });
}

function pathnameFor(owner: string, id: string) {
  return `backup-imports/${createHash('sha256').update(owner).digest('hex')}/${id}.json`;
}

function mockBlob(body: string, size = Buffer.byteLength(body)) {
  const { body: stream, headers } = new Response(body);
  getBlob.mockResolvedValue({ statusCode: 200, stream: stream!, headers, blob: { size } } as unknown as Awaited<ReturnType<typeof get>>);
}

const originalToken = process.env['BLOB_READ_WRITE_TOKEN'];
const originalProvider = process.env['BACKUP_STORAGE_PROVIDER'];
beforeEach(() => {
  jest.resetAllMocks();
  process.env['BLOB_READ_WRITE_TOKEN'] = storageToken;
  delete process.env['BACKUP_STORAGE_PROVIDER'];
  signIn('owner');
});
afterEach(() => {
  jest.restoreAllMocks();
});
afterAll(() => {
  if (originalToken === undefined) delete process.env['BLOB_READ_WRITE_TOKEN'];
  else process.env['BLOB_READ_WRITE_TOKEN'] = originalToken;
  if (originalProvider === undefined) delete process.env['BACKUP_STORAGE_PROVIDER'];
  else process.env['BACKUP_STORAGE_PROVIDER'] = originalProvider;
});

test('issues a short-lived upload token with a server-generated, owner-scoped path', async () => {
  const now = Date.now();
  const response = await issueUpload(request('/upload', '{"pathname":"other-user.json"}'));
  const credentials = await response.json();
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(credentials.transport).toBe('vercel-blob');
  expect(credentials.uploadId).toMatch(/^[0-9a-f-]{36}$/);
  expect(credentials.pathname).toBe(pathnameFor('owner', credentials.uploadId));
  expect(credentials.clientToken).not.toContain(storageToken);
  const payload = getPayloadFromClientToken(credentials.clientToken);
  expect(payload).toMatchObject({
    pathname: credentials.pathname,
    allowedContentTypes: ['application/json'],
    maximumSizeInBytes: 10_485_760,
    allowOverwrite: false,
    addRandomSuffix: false,
    ttlDays: 1,
  });
  expect(payload.validUntil).toBeGreaterThanOrEqual(now + 300_000);
  expect(payload.validUntil).toBeLessThanOrEqual(Date.now() + 300_000);
});

test('does not issue tokens or read Blob storage for unauthenticated requests', async () => {
  auth.mockResolvedValue({ error: new NextResponse(null, { status: 401 }) });
  expect((await issueUpload(request('/upload'))).status).toBe(401);
  expect((await importBackup(request(`?uploadId=${uploadId}`))).status).toBe(401);
  expect(getBlob).not.toHaveBeenCalled();
});

test('reports missing Blob configuration without affecting direct imports', async () => {
  delete process.env['BLOB_READ_WRITE_TOKEN'];
  expect((await issueUpload(request('/upload'))).status).toBe(503);
  expect((await importBackup(request('?mode=merge', '{}'))).status).toBe(400);
  expect(getBlob).not.toHaveBeenCalled();
});

test('does not fall back to Vercel when an unsupported provider is configured', async () => {
  process.env['BACKUP_STORAGE_PROVIDER'] = 'unknown';
  expect((await issueUpload(request('/upload'))).status).toBe(503);
  expect((await importBackup(request(`?uploadId=${uploadId}`))).status).toBe(503);
  expect((await importBackup(request('?mode=merge', '{}'))).status).toBe(400);
  expect(getBlob).not.toHaveBeenCalled();
});

test('the routes can issue, read, and remove an upload through a different storage implementation', async () => {
  const remove = jest.fn(async () => {});
  const storage: backupStorage.BackupStorage = {
    createUpload: jest.fn(async (key) => ({
      transport: 'vercel-blob' as const,
      pathname: key,
      clientToken: 'test-transport-token',
    })),
    open: jest.fn(async () => ({ stream: new Response('broken JSON').body!, remove })),
  };
  jest.spyOn(backupStorage, 'getBackupStorage').mockReturnValue(storage);

  const issued = await issueUpload(request('/upload'));
  const session = await issued.json();
  expect(issued.status).toBe(200);
  expect(storage.createUpload).toHaveBeenCalledWith(pathnameFor('owner', session.uploadId), {
    contentType: 'application/json',
    maximumSizeInBytes: BACKUP_MAX_BYTES,
    expiresAt: expect.any(Number),
    retentionDays: 1,
  });
  const imported = await importBackup(request(`?mode=replace&uploadId=${session.uploadId}`));
  expect(imported.status).toBe(400);
  expect(storage.open).toHaveBeenCalledWith(pathnameFor('owner', session.uploadId));
  expect(remove).toHaveBeenCalledTimes(1);
  expect(getBlob).not.toHaveBeenCalled();
  expect(deleteBlob).not.toHaveBeenCalled();
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test('rejects invalid identifiers without asking Blob to read an arbitrary path', async () => {
  expect((await importBackup(request('?uploadId=https%3A%2F%2Fstorage.example.com%2Ffile'))).status).toBe(400);
  expect(getBlob).not.toHaveBeenCalled();
});

test('a different account can only look for the ID under its own namespace', async () => {
  signIn('another-user');
  getBlob.mockResolvedValue(null);
  expect((await importBackup(request(`?uploadId=${uploadId}`))).status).toBe(404);
  expect(getBlob).toHaveBeenCalledWith(pathnameFor('another-user', uploadId), {
    access: 'private', token: storageToken, useCache: false,
  });
  expect(deleteBlob).not.toHaveBeenCalled();
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test('imports a staged legacy backup over 4.5 MB with the original checksum and returns SSE', async () => {
  const data = {
    categories: [], accounts: [], categoryBudgets: [], debts: [],
    transfers: [], transactions: [], labels: [], transactionLabels: [],
  };
  const recordCounts = Object.fromEntries(Object.keys(data).map(key => [key, 0]));
  const body = JSON.stringify({
    exportVersion: '1.0.0', exportDate: '2025-01-01T00:00:00.000Z', appVersion: 'test',
    user: { email: 'test@example.com', settings: { timezone: 'UTC', locale: 'en', date_format: 'test', number_format: 'test' } },
    data,
    metadata: { totalRecords: 0, recordCounts, checksum: createHash('sha256').update(JSON.stringify(data)).digest('hex').slice(0, 16) },
    padding: 'x'.repeat(4_600_000),
  });
  mockBlob(body);
  findUser.mockResolvedValue({ email: 'test@example.com' } as Awaited<ReturnType<typeof prisma.user.findUnique>>);
  const response = await importBackup(request(`?mode=merge&uploadId=${uploadId}`));
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toBe('text/event-stream');
  expect(await response.text()).toContain('"done":true');
  expect(deleteBlob).toHaveBeenCalledWith(pathnameFor('owner', uploadId), { token: storageToken });
});

test('deletes malformed uploads and does not start a replace transaction', async () => {
  mockBlob('broken JSON');
  const response = await importBackup(request(`?mode=replace&uploadId=${uploadId}`));
  expect(response.status).toBe(400);
  expect(deleteBlob).toHaveBeenCalledTimes(1);
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test('enforces the exact limit using bytes read, even if reported metadata is smaller', async () => {
  const body = `{"data":"${'é'.repeat((BACKUP_MAX_BYTES - 12) / 2)}x"}`;
  expect(Buffer.byteLength(body)).toBe(BACKUP_MAX_BYTES);
  mockBlob(body, 0);
  const accepted = await importBackup(request(`?uploadId=${uploadId}`));
  expect(accepted.status).toBe(400); // JSON parsed, but deliberately not a valid backup.
  expect(await accepted.json()).toMatchObject({ error: 'Invalid backup file format' });

  mockBlob(`${body} `, 0);
  expect((await importBackup(request(`?uploadId=${uploadId}`))).status).toBe(413);
  expect(deleteBlob).toHaveBeenCalledTimes(2);
});
