/**
 * Shared cookie-based client transport: one refresh mutex for every caller
 * (Axios, AuthContext, AI streaming, backup upload/SSE).
 */
import {
  authFetch,
  purgeLegacyTokenStorage,
  refreshSession,
  setSessionLostHandler,
} from '../authTransport';

jest.mock('@/utils/constants', () => ({ APP_CONFIG: { api: { baseUrl: '/api/v1' } } }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn() }));

const fetchMock = jest.fn();
const unauthorized = () => Response.json({ success: false, error: { code: 'AUTH_REQUIRED' } }, { status: 401 });
const ok = () => Response.json({ success: true, data: { user: { id: 'user-1' } } });
const callsTo = (url: string) => fetchMock.mock.calls.filter(([target]) => target === url);

beforeEach(() => {
  fetchMock.mockReset();
  jest.spyOn(globalThis, 'fetch').mockImplementation(fetchMock);
  setSessionLostHandler(null);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('authFetch', () => {
  test('always sends cookies (credentials: include) and no Authorization header', async () => {
    fetchMock.mockResolvedValue(ok());

    await authFetch('/api/v1/accounts');

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/accounts', expect.objectContaining({ credentials: 'include' }));
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toBeUndefined();
  });

  test('on 401 refreshes once through the shared mutex and retries the original request', async () => {
    fetchMock.mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(ok()).mockResolvedValueOnce(ok());

    const response = await authFetch('/api/v1/auth/me');

    expect(response.status).toBe(200);
    expect(callsTo('/api/v1/auth/me')).toHaveLength(2);
    expect(callsTo('/api/v1/auth/refresh')).toEqual([
      ['/api/v1/auth/refresh', expect.objectContaining({ method: 'POST', credentials: 'include' })],
    ]);
    expect(fetchMock.mock.calls[1]?.[1]?.body).toBeUndefined();
  });

  test('concurrent 401s share a single refresh', async () => {
    // Both data endpoints fail once, then succeed on their retry.
    let dataCalls = 0;
    fetchMock.mockImplementation(async (url: string) => (url.endsWith('/auth/refresh') ? ok() : ++dataCalls > 2 ? ok() : unauthorized()));

    const [a, b] = await Promise.all([authFetch('/api/v1/transactions'), authFetch('/api/v1/accounts')]);

    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(callsTo('/api/v1/auth/refresh')).toHaveLength(1);
  });

  test('does not retry more than once', async () => {
    fetchMock.mockImplementation(async (url: string) => (url === '/api/v1/auth/refresh' ? ok() : unauthorized()));

    const response = await authFetch('/api/v1/transactions');

    expect(response.status).toBe(401);
    expect(callsTo('/api/v1/transactions')).toHaveLength(2);
    expect(callsTo('/api/v1/auth/refresh')).toHaveLength(1);
  });

  test('when the refresh itself is rejected the session-lost handler runs and nothing is retried', async () => {
    const lost = jest.fn();
    setSessionLostHandler(lost);
    fetchMock.mockImplementation(async (url: string) =>
      url === '/api/v1/auth/refresh'
        ? Response.json({ success: false, error: { code: 'TOKEN_REUSED' } }, { status: 401 })
        : unauthorized()
    );

    const response = await authFetch('/api/v1/transactions');

    expect(response.status).toBe(401);
    expect(callsTo('/api/v1/transactions')).toHaveLength(1);
    expect(lost).toHaveBeenCalledTimes(1);
    expect(lost).toHaveBeenCalledWith('session_expired');
  });

  test('a failed refresh call (network/5xx) is not treated as a lost session', async () => {
    const lost = jest.fn();
    setSessionLostHandler(lost);
    fetchMock.mockImplementation(async (url: string) =>
      url === '/api/v1/auth/refresh' ? new Response(null, { status: 503 }) : unauthorized()
    );

    const response = await authFetch('/api/v1/transactions');

    expect(response.status).toBe(401);
    expect(callsTo('/api/v1/transactions')).toHaveLength(1);
    expect(lost).not.toHaveBeenCalled();
  });

  test.each(['/api/v1/auth/login', '/api/v1/auth/register', '/api/v1/auth/logout'])(
    'never refreshes or retries %s',
    async (url) => {
      fetchMock.mockResolvedValue(unauthorized());

      const response = await authFetch(url, { method: 'POST' });

      expect(response.status).toBe(401);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  );

  test('does not replay a consumed streaming body', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"a":1}'));
        controller.close();
      },
    });
    fetchMock.mockResolvedValue(unauthorized());

    await authFetch('/api/v1/backup/import', { method: 'POST', body: stream });

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('a Blob body (backup import) is replayable', async () => {
    fetchMock.mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(ok()).mockResolvedValueOnce(ok());

    const response = await authFetch('/api/v1/backup/import', { method: 'POST', body: new Blob(['{}']) });

    expect(response.status).toBe(200);
    expect(callsTo('/api/v1/backup/import')).toHaveLength(2);
  });
});

describe('refreshSession', () => {
  test('returns refreshed on success', async () => {
    fetchMock.mockResolvedValue(ok());

    await expect(refreshSession()).resolves.toBe('refreshed');
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
  });

  test('returns unavailable when the network fails', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(refreshSession()).resolves.toBe('unavailable');
  });
});

describe('purgeLegacyTokenStorage', () => {
  test('removes the legacy localStorage keys without reading their values', () => {
    const removeItem = jest.fn();
    const getItem = jest.fn();
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: { removeItem, getItem } } });

    try {
      purgeLegacyTokenStorage();
    } finally {
      Reflect.deleteProperty(globalThis, 'window');
    }

    expect(getItem).not.toHaveBeenCalled();
    expect(removeItem.mock.calls.map(([key]) => key)).toEqual([
      'finance-app-auth-token',
      'finance-app-refresh-token',
      'finance-app-user-data',
    ]);
  });

  test('is a no-op without localStorage (SSR)', () => {
    expect(() => purgeLegacyTokenStorage()).not.toThrow();
  });
});
