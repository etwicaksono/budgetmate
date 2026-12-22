import { put } from '@vercel/blob/client';
import { backupService } from '../backupService';

jest.mock('@vercel/blob/client', () => ({ put: jest.fn() }));
jest.mock('../api', () => ({ apiClient: {} }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn() }));
jest.mock('@/utils/constants', () => ({
  APP_CONFIG: { api: { baseUrl: '/api/v1' } },
}));

const fetchMock = jest.fn();
const putMock = jest.mocked(put);
const endpoint = '/api/v1/backup/import';
const upload = {
  uploadId: '3dbaa368-84b6-4480-8ebb-2824f217afb1',
  transport: 'vercel-blob',
  pathname: 'backup.json',
  clientToken: 'scoped',
};

function backupFile(bytes: number) {
  const content = '{"text":"é"}';
  const padding = ' '.repeat(bytes - Buffer.byteLength(content));
  return new File([content, padding], 'backup.json', { type: 'application/json' });
}

function importStream() {
  return new Response('data: {"progress":100,"step":"savedFilters"}\n\ndata: {"done":true,"result":{}}\n\n', {
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(globalThis, 'fetch').mockImplementation(fetchMock);
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('sends the original file directly through the last byte of the direct range', async () => {
  const file = backupFile(4_194_304);
  const progress = jest.fn();
  fetchMock.mockResolvedValue(importStream());

  await expect(backupService.importData(file, 'merge', progress)).resolves.toMatchObject({ success: true });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  // Cookies carry the session: no Authorization header, credentials included.
  expect(fetchMock).toHaveBeenCalledWith(`${endpoint}?mode=merge`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: file,
  });
  expect(JSON.stringify(fetchMock.mock.calls)).not.toContain('Authorization');
  expect(putMock).not.toHaveBeenCalled();
  expect(progress).toHaveBeenCalledWith(100, 'savedFilters');
});

test.each([4_194_305, 4_600_000, 10_485_760])('uploads %s bytes to private Blob and posts only the reference', async (bytes) => {
  const file = backupFile(bytes);
  const progress = jest.fn();
  fetchMock.mockResolvedValueOnce(Response.json(upload));
  fetchMock.mockResolvedValueOnce(importStream());
  putMock.mockImplementation(async (_path, _file, options) => {
    expect(fetchMock).toHaveBeenCalledTimes(1);
    options.onUploadProgress?.({ loaded: bytes / 2, total: bytes, percentage: 50 });
    return {} as Awaited<ReturnType<typeof put>>;
  });

  await expect(backupService.importData(file, 'replace', progress)).resolves.toMatchObject({ success: true });
  expect(fetchMock).toHaveBeenNthCalledWith(1, `${endpoint}/upload`, {
    method: 'POST', credentials: 'include',
  });
  expect(putMock).toHaveBeenCalledWith('backup.json', file, expect.objectContaining({
    access: 'private', token: 'scoped', contentType: 'application/json',
  }));
  expect(fetchMock).toHaveBeenNthCalledWith(2, `${endpoint}?mode=replace&uploadId=${upload.uploadId}`, {
    method: 'POST', credentials: 'include', body: undefined,
  });
  expect(progress.mock.calls).toEqual([[0, 'upload'], [50, 'upload'], [0, 'import'], [100, 'savedFilters']]);
});

test('refreshes once through the shared transport when the upload-init request is rejected with 401', async () => {
  const file = backupFile(4_600_000);
  fetchMock.mockImplementation(async (url: string) => {
    if (url === '/api/v1/auth/refresh') return Response.json({ success: true, data: {} });
    if (url === `${endpoint}/upload`) {
      return fetchMock.mock.calls.filter(([target]) => target === url).length === 1
        ? Response.json({ success: false }, { status: 401 })
        : Response.json(upload);
    }
    return importStream();
  });
  putMock.mockResolvedValue({} as Awaited<ReturnType<typeof put>>);

  await expect(backupService.importData(file)).resolves.toMatchObject({ success: true });

  expect(fetchMock.mock.calls.filter(([target]) => target === '/api/v1/auth/refresh')).toHaveLength(1);
  expect(fetchMock.mock.calls.filter(([target]) => target === `${endpoint}/upload`)).toHaveLength(2);
  expect(putMock).toHaveBeenCalledTimes(1);
});

test('does not start import when the upload fails', async () => {
  fetchMock.mockResolvedValueOnce(Response.json(upload));
  putMock.mockRejectedValueOnce(new Error('Network failed'));
  await expect(backupService.importData(backupFile(4_600_000))).rejects.toThrow('Network failed');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test.each([
  { ...upload, transport: 'unsupported' },
  { ...upload, clientToken: '' },
  { ...upload, uploadId: 'invalid-id' },
])('rejects invalid upload instructions before sending the file', async (session) => {
  fetchMock.mockResolvedValueOnce(Response.json(session));
  await expect(backupService.importData(backupFile(4_600_000))).rejects.toThrow(
    'Invalid or unsupported backup upload instructions.'
  );
  expect(putMock).not.toHaveBeenCalled();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('rejects a file above 10 MiB before making any requests', async () => {
  const file = backupFile(10_485_761);
  await expect(backupService.validateBackupFile(file)).resolves.toMatchObject({ valid: false });
  await expect(backupService.importData(file)).rejects.toThrow('10 MiB');
  expect(fetchMock).not.toHaveBeenCalled();
  expect(putMock).not.toHaveBeenCalled();
});
