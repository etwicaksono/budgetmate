/**
 * Auth route handler tests (login / register / refresh / logout / me).
 *
 * Prisma, the refresh-session service, JWT signing, and password hashing are
 * mocked: these verify the orchestration inside the route handlers (validation,
 * rate limiting, lookup, credential check, cookie transport, no tokens in JSON,
 * CSRF gate, error mapping). They do NOT run against a real database and do not
 * sign or verify real tokens (see jwt.test.ts / refreshSession.test.ts for those).
 */
import { NextRequest, NextResponse } from 'next/server';

import { GET as me } from '../../../../app/api/v1/auth/me/route';
import { POST as login } from '../../../../app/api/v1/auth/login/route';
import { POST as logout } from '../../../../app/api/v1/auth/logout/route';
import { POST as refresh } from '../../../../app/api/v1/auth/refresh/route';
import { POST as register } from '../../../../app/api/v1/auth/register/route';
import { checkRateLimit, requireAuth } from '@/lib/auth/middleware';
import { createRefreshSession, revokeRefreshSession, rotateRefreshSession } from '@/lib/auth/refreshSession';
import { ACCESS_TOKEN_COOKIE, AUTH_API_PATH, REFRESH_TOKEN_COOKIE } from '@/lib/auth/cookies';
import { hashPassword, validatePasswordStrength, verifyPassword } from '@/lib/auth/password';
import { prisma } from '@/lib/db/prisma';

jest.mock('@/lib/db/prisma', () => ({
  prisma: {
    user: { findFirst: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    category: { create: jest.fn() },
    account: { create: jest.fn() },
    $transaction: jest.fn(),
  },
}));
jest.mock('@/lib/auth/refreshSession', () => ({
  createRefreshSession: jest.fn(),
  rotateRefreshSession: jest.fn(),
  revokeRefreshSession: jest.fn(),
}));
jest.mock('@/lib/auth/password', () => ({
  hashPassword: jest.fn(),
  verifyPassword: jest.fn(),
  validatePasswordStrength: jest.fn(),
  generateRandomPassword: jest.fn(),
}));
jest.mock('@/lib/auth/middleware', () => ({ requireAuth: jest.fn(), checkRateLimit: jest.fn() }));

const auth = jest.mocked(requireAuth);
const rateLimit = jest.mocked(checkRateLimit);
const startSession = jest.mocked(createRefreshSession);
const rotate = jest.mocked(rotateRefreshSession);
const revoke = jest.mocked(revokeRefreshSession);
const origin = 'http://localhost:3000';
const base = `http://localhost${AUTH_API_PATH}`;
const post = (path: string, body: unknown, headers: Record<string, string> = { origin }) =>
  new NextRequest(`${base}/${path}`, { method: 'POST', body: JSON.stringify(body), headers });

const storedUser = {
  id: 'user-1',
  email: 'user@example.com',
  username: 'user',
  password_hash: 'hashed',
  full_name: 'User One',
  timezone: 'Asia/Jakarta',
  has_ai_access: false,
};
const profile = {
  id: 'user-1',
  email: 'user@example.com',
  username: 'user',
  full_name: 'User One',
  timezone: 'Asia/Jakarta',
  has_ai_access: false,
};
const sessionUser = {
  user_id: 'user-1',
  email: 'user@example.com',
  username: 'user',
  full_name: 'User One',
  timezone: 'Asia/Jakarta',
  has_ai_access: false,
};

const credentials = { email_or_username: 'user@example.com', password: 'StrongPass1!' };

type Body = { success: boolean; data?: Record<string, unknown> | null; error?: { code: string; details?: unknown } };

async function bodyOf(response: Response) {
  return (await response.json()) as Body;
}

function setCookies(response: Response): Record<string, string> {
  const out: Record<string, string> = {};
  for (const cookie of response.headers.getSetCookie()) {
    out[cookie.split('=')[0] ?? ''] = cookie;
  }
  return out;
}

beforeEach(() => {
  jest.resetAllMocks();
  rateLimit.mockReturnValue(true);
});

describe('CSRF gate on auth routes', () => {
  test.each([
    ['login', () => login(post('login', credentials, {}))],
    ['register', () => register(post('register', credentials, {}))],
    ['refresh', () => refresh(post('refresh', {}, {}))],
    ['logout', () => logout(post('logout', {}, {}))],
  ])('%s rejects a mutating request without a trusted Origin', async (_name, run) => {
    const response = await run();
    expect(response.status).toBe(403);
    expect((await bodyOf(response)).error?.code).toBe('CSRF_REJECTED');
  });
});

describe('POST /api/v1/auth/login', () => {
  const loginTx = { user: { update: jest.fn().mockResolvedValue(storedUser) } };
  const runLoginTransaction = () =>
    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: (t: typeof loginTx) => Promise<unknown>) => fn(loginTx));

  test('returns 400 with validation details for an invalid payload', async () => {
    const response = await login(post('login', { email_or_username: 'x' }));

    expect(response.status).toBe(400);
    expect((await bodyOf(response)).error?.code).toBe('VALIDATION_ERROR');
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
  });

  test('returns 429 when the rate limit is exceeded', async () => {
    rateLimit.mockReturnValue(false);

    const response = await login(post('login', credentials));

    expect(response.status).toBe(429);
    expect(rateLimit).toHaveBeenCalledWith('login:user@example.com', 5, 60000);
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
  });

  test('returns 401 without checking a password when the user does not exist', async () => {
    jest.mocked(prisma.user.findFirst).mockResolvedValue(null);

    const response = await login(post('login', credentials));

    expect(response.status).toBe(401);
    expect((await bodyOf(response)).error?.code).toBe('INVALID_CREDENTIALS');
    expect(verifyPassword).not.toHaveBeenCalled();
  });

  test('returns 401 for a wrong password and starts no session', async () => {
    jest.mocked(prisma.user.findFirst).mockResolvedValue(storedUser as never);
    jest.mocked(verifyPassword).mockResolvedValue(false);

    const response = await login(post('login', credentials));

    expect(response.status).toBe(401);
    expect(verifyPassword).toHaveBeenCalledWith('StrongPass1!', 'hashed');
    expect(startSession).not.toHaveBeenCalled();
    expect(setCookies(response)).toEqual({});
  });

  test('sets httpOnly cookies and returns only the user profile — no tokens in JSON', async () => {
    jest.mocked(prisma.user.findFirst).mockResolvedValue(storedUser as never);
    jest.mocked(verifyPassword).mockResolvedValue(true);
    startSession.mockResolvedValue({ accessToken: 'raw-access-token', refreshToken: 'raw-refresh-token' });
    runLoginTransaction();

    const response = await login(post('login', { ...credentials, email_or_username: 'USER@EXAMPLE.COM' }));
    const body = await bodyOf(response);
    const cookies = setCookies(response);

    expect(response.status).toBe(200);
    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: {
        OR: [{ email: 'user@example.com' }, { username: 'user@example.com' }],
        deleted_at: null,
      },
    });
    // Last-login metadata and the refresh session are written through ONE transaction client.
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(loginTx.user.update).toHaveBeenCalledWith({ where: { id: 'user-1' }, data: { updated_at: expect.any(Date) } });
    expect(startSession).toHaveBeenCalledWith(profile, expect.any(Date), loginTx);
    expect(prisma.user.update).not.toHaveBeenCalled();

    expect(body.data).toEqual({ user: profile });
    expect(JSON.stringify(body)).not.toMatch(/raw-access-token|raw-refresh-token|access_token|refresh_token/);
    expect(cookies[ACCESS_TOKEN_COOKIE]).toMatch(/^budgetmate_access=raw-access-token; Path=\/; /);
    expect(cookies[ACCESS_TOKEN_COOKIE]).toContain('HttpOnly');
    expect(cookies[ACCESS_TOKEN_COOKIE]).toContain('SameSite=lax');
    expect(cookies[REFRESH_TOKEN_COOKIE]).toMatch(/^budgetmate_refresh=raw-refresh-token; Path=\/api\/v1\/auth; /);
    expect(cookies[REFRESH_TOKEN_COOKIE]).toContain('HttpOnly');
    expect(cookies[REFRESH_TOKEN_COOKIE]).toContain('SameSite=lax');
  });

  test('does not report a successful login when the refresh session cannot be persisted', async () => {
    jest.mocked(prisma.user.findFirst).mockResolvedValue(storedUser as never);
    jest.mocked(verifyPassword).mockResolvedValue(true);
    startSession.mockRejectedValue(new Error('db down'));
    runLoginTransaction();

    const response = await login(post('login', credentials));

    expect(response.status).toBe(500);
    expect((await bodyOf(response)).error?.code).toBe('INTERNAL_ERROR');
    expect(setCookies(response)).toEqual({});
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  test('does not report a successful login when the transaction fails to commit', async () => {
    jest.mocked(prisma.user.findFirst).mockResolvedValue(storedUser as never);
    jest.mocked(verifyPassword).mockResolvedValue(true);
    startSession.mockResolvedValue({ accessToken: 'raw-access-token', refreshToken: 'raw-refresh-token' });
    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: (t: typeof loginTx) => Promise<unknown>) => {
      await fn(loginTx);
      throw new Error('commit failed');
    });

    const response = await login(post('login', credentials));

    expect(startSession).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(500);
    expect((await bodyOf(response)).error?.code).toBe('INTERNAL_ERROR');
    expect(setCookies(response)).toEqual({});
  });
});

describe('POST /api/v1/auth/register', () => {
  const payload = {
    email: 'new@example.com',
    username: 'newuser',
    password: 'StrongPass1!',
    full_name: 'New User',
  };
  const createdUser = {
    id: 'user-2',
    email: 'new@example.com',
    username: 'newuser',
    full_name: 'New User',
    timezone: 'UTC',
    created_at: new Date('2026-12-01T00:00:00.000Z'),
    has_ai_access: false,
  };

  test('returns 400 when the payload is invalid', async () => {
    const response = await register(post('register', { email: 'nope' }));

    expect(response.status).toBe(400);
    expect((await bodyOf(response)).error?.code).toBe('VALIDATION_ERROR');
  });

  test('returns 400 WEAK_PASSWORD without hashing when the password is weak', async () => {
    jest.mocked(validatePasswordStrength).mockReturnValue({ isValid: false, errors: ['too weak'] });

    const response = await register(post('register', payload));

    expect(response.status).toBe(400);
    const body = await bodyOf(response);
    expect(body.error?.code).toBe('WEAK_PASSWORD');
    expect(body.error?.details).toEqual(['too weak']);
    expect(hashPassword).not.toHaveBeenCalled();
  });

  test('returns 409 when the email or username is already taken', async () => {
    jest.mocked(validatePasswordStrength).mockReturnValue({ isValid: true, errors: [] });
    jest.mocked(prisma.user.findFirst).mockResolvedValue({ ...storedUser, email: 'new@example.com' } as never);

    const response = await register(post('register', payload));

    expect(response.status).toBe(409);
    expect((await bodyOf(response)).error?.code).toBe('USER_EXISTS');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test('creates the user with AI access disabled, starts a session, and returns cookies without tokens', async () => {
    jest.mocked(validatePasswordStrength).mockReturnValue({ isValid: true, errors: [] });
    jest.mocked(prisma.user.findFirst).mockResolvedValue(null);
    jest.mocked(hashPassword).mockResolvedValue('hashed-new');
    startSession.mockResolvedValue({ accessToken: 'raw-access-token', refreshToken: 'raw-refresh-token' });
    const tx = {
      user: { create: jest.fn().mockResolvedValue(createdUser) },
      category: { create: jest.fn().mockResolvedValue({ id: 'cat' }) },
      account: { create: jest.fn() },
    };
    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx));

    const response = await register(post('register', { ...payload, email: 'NEW@Example.com', username: 'NewUser' }));
    const body = await bodyOf(response);
    const cookies = setCookies(response);

    expect(response.status).toBe(201);
    expect(tx.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'new@example.com',
        username: 'newuser',
        password_hash: 'hashed-new',
        full_name: 'New User',
        email_verified: false,
      }),
    });
    expect(tx.user.create.mock.calls[0]?.[0].data).not.toHaveProperty('has_ai_access');
    expect(tx.account.create).toHaveBeenCalled();
    // The session is created with the SAME transaction client as the user.
    expect(startSession).toHaveBeenCalledWith(
      {
        id: 'user-2',
        email: 'new@example.com',
        username: 'newuser',
        full_name: 'New User',
        timezone: 'UTC',
        has_ai_access: false,
      },
      expect.any(Date),
      tx
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(body.data).toEqual({
      user: {
        id: 'user-2',
        email: 'new@example.com',
        username: 'newuser',
        full_name: 'New User',
        created_at: createdUser.created_at.toISOString(),
        timezone: 'UTC',
        has_ai_access: false,
      },
    });
    expect(JSON.stringify(body)).not.toMatch(/raw-access-token|raw-refresh-token|access_token|refresh_token/);
    expect(cookies[ACCESS_TOKEN_COOKIE]).toContain('HttpOnly');
    expect(cookies[REFRESH_TOKEN_COOKIE]).toContain('HttpOnly');
  });

  test('returns 500 without cookies when the session cannot be persisted after creating the user', async () => {
    jest.mocked(validatePasswordStrength).mockReturnValue({ isValid: true, errors: [] });
    jest.mocked(prisma.user.findFirst).mockResolvedValue(null);
    jest.mocked(hashPassword).mockResolvedValue('hashed-new');
    startSession.mockRejectedValue(new Error('db down'));
    const tx = {
      user: { create: jest.fn().mockResolvedValue(createdUser) },
      category: { create: jest.fn().mockResolvedValue({ id: 'cat' }) },
      account: { create: jest.fn() },
    };
    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx));

    const response = await register(post('register', payload));

    expect(response.status).toBe(500);
    expect(setCookies(response)).toEqual({});
  });

  test('propagates a session failure inside the transaction callback (user creation is rolled back)', async () => {
    jest.mocked(validatePasswordStrength).mockReturnValue({ isValid: true, errors: [] });
    jest.mocked(prisma.user.findFirst).mockResolvedValue(null);
    jest.mocked(hashPassword).mockResolvedValue('hashed-new');
    startSession.mockRejectedValue(new Error('db down'));
    const tx = {
      user: { create: jest.fn().mockResolvedValue(createdUser) },
      category: { create: jest.fn().mockResolvedValue({ id: 'cat' }) },
      account: { create: jest.fn() },
    };
    let callbackError: unknown = 'callback resolved';
    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: (t: typeof tx) => Promise<unknown>) => {
      try {
        await fn(tx);
      } catch (error) {
        callbackError = error;
      }
    });

    const response = await register(post('register', payload));

    expect(callbackError).toBeInstanceOf(Error);
    expect((callbackError as Error).message).toBe('db down');
    expect(response.status).toBe(500);
    expect((await bodyOf(response)).error?.code).toBe('INTERNAL_ERROR');
    expect(setCookies(response)).toEqual({});
  });

  test('does not report a successful registration when the transaction fails to commit', async () => {
    jest.mocked(validatePasswordStrength).mockReturnValue({ isValid: true, errors: [] });
    jest.mocked(prisma.user.findFirst).mockResolvedValue(null);
    jest.mocked(hashPassword).mockResolvedValue('hashed-new');
    startSession.mockResolvedValue({ accessToken: 'raw-access-token', refreshToken: 'raw-refresh-token' });
    const tx = {
      user: { create: jest.fn().mockResolvedValue(createdUser) },
      category: { create: jest.fn().mockResolvedValue({ id: 'cat' }) },
      account: { create: jest.fn() },
    };
    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: (t: typeof tx) => Promise<unknown>) => {
      await fn(tx);
      throw new Error('commit failed');
    });

    const response = await register(post('register', payload));

    expect(startSession).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(500);
    expect((await bodyOf(response)).error?.code).toBe('INTERNAL_ERROR');
    expect(setCookies(response)).toEqual({});
  });
});

describe('POST /api/v1/auth/refresh', () => {
  test('rejects a request without a refresh cookie and clears both cookies', async () => {
    const response = await refresh(post('refresh', {}));

    expect(response.status).toBe(401);
    expect((await bodyOf(response)).error?.code).toBe('INVALID_TOKEN');
    expect(rotate).not.toHaveBeenCalled();
    const cookies = setCookies(response);
    expect(cookies[ACCESS_TOKEN_COOKIE]).toContain('Max-Age=0');
    expect(cookies[REFRESH_TOKEN_COOKIE]).toContain('Max-Age=0');
  });

  test('ignores a refresh token supplied in the JSON body (legacy transport)', async () => {
    const response = await refresh(post('refresh', { refresh_token: 'legacy-body-token' }));

    expect(response.status).toBe(401);
    expect(rotate).not.toHaveBeenCalled();
  });

  test.each(['INVALID_TOKEN', 'TOKEN_EXPIRED', 'TOKEN_REUSED', 'USER_NOT_FOUND'] as const)(
    'maps a %s rotation rejection to 401 and clears the cookies',
    async (code) => {
      rotate.mockResolvedValue({ status: 'rejected', code });
      const response = await refresh(post('refresh', {}, { origin, cookie: `${REFRESH_TOKEN_COOKIE}=raw-refresh` }));

      expect(response.status).toBe(401);
      expect((await bodyOf(response)).error?.code).toBe(code);
      expect(rotate).toHaveBeenCalledWith('raw-refresh');
      expect(Object.values(setCookies(response)).every((c) => c.includes('Max-Age=0'))).toBe(true);
    }
  );

  test('rotates: sets new cookies and returns the user without any token in the body', async () => {
    rotate.mockResolvedValue({
      status: 'rotated',
      user: sessionUser,
      accessToken: 'raw-access-2',
      refreshToken: 'raw-refresh-2',
    });

    const response = await refresh(post('refresh', {}, { origin, cookie: `${REFRESH_TOKEN_COOKIE}=raw-refresh` }));
    const body = await bodyOf(response);
    const cookies = setCookies(response);

    expect(response.status).toBe(200);
    expect(body.data).toEqual({ user: profile });
    expect(JSON.stringify(body)).not.toMatch(/raw-access-2|raw-refresh-2|access_token|refresh_token/);
    expect(cookies[ACCESS_TOKEN_COOKIE]).toMatch(/^budgetmate_access=raw-access-2; Path=\/; /);
    expect(cookies[ACCESS_TOKEN_COOKIE]).toContain('HttpOnly');
    expect(cookies[REFRESH_TOKEN_COOKIE]).toMatch(/^budgetmate_refresh=raw-refresh-2; Path=\/api\/v1\/auth; /);
    expect(cookies[REFRESH_TOKEN_COOKIE]).toContain('HttpOnly');
  });

  test('returns 500 and keeps the existing cookies when rotation fails mid-transaction', async () => {
    rotate.mockRejectedValue(new Error('unique violation'));

    const response = await refresh(post('refresh', {}, { origin, cookie: `${REFRESH_TOKEN_COOKIE}=raw-refresh` }));

    expect(response.status).toBe(500);
    expect((await bodyOf(response)).error?.code).toBe('INTERNAL_ERROR');
    expect(setCookies(response)).toEqual({});
  });
});

describe('POST /api/v1/auth/logout', () => {
  test('revokes the refresh session from the cookie even without a valid access token', async () => {
    revoke.mockResolvedValue('revoked');
    auth.mockResolvedValue({ error: NextResponse.json({ success: false }, { status: 401 }) });

    const response = await logout(post('logout', {}, { origin, cookie: `${REFRESH_TOKEN_COOKIE}=raw-refresh` }));
    const cookies = setCookies(response);

    expect(response.status).toBe(200);
    expect(auth).not.toHaveBeenCalled();
    expect(revoke).toHaveBeenCalledWith('raw-refresh');
    expect(Object.values(cookies)).toHaveLength(2);
    expect(Object.values(cookies).every((c) => c.includes('Max-Age=0'))).toBe(true);
    expect(JSON.stringify(await bodyOf(response))).not.toContain('raw-refresh');
  });

  test('is idempotent when no refresh cookie is presented', async () => {
    const response = await logout(post('logout', {}));

    expect(response.status).toBe(200);
    expect(revoke).not.toHaveBeenCalled();
    expect(Object.values(setCookies(response)).every((c) => c.includes('Max-Age=0'))).toBe(true);
  });

  test('does not claim success or clear cookies when the server-side revocation fails', async () => {
    revoke.mockRejectedValue(new Error('db down'));

    const response = await logout(post('logout', {}, { origin, cookie: `${REFRESH_TOKEN_COOKIE}=raw-refresh` }));

    expect(response.status).toBe(500);
    expect((await bodyOf(response)).error?.code).toBe('LOGOUT_FAILED');
    expect(setCookies(response)).toEqual({});
  });
});

describe('GET /api/v1/auth/me', () => {
  test('passes the 401 through when unauthenticated', async () => {
    auth.mockResolvedValue({ error: NextResponse.json({ success: false, error: { code: 'AUTH_REQUIRED' } }, { status: 401 }) });

    const response = await me(new NextRequest(`${base}/me`));

    expect(response.status).toBe(401);
  });

  test('returns the bootstrap user including timezone and has_ai_access', async () => {
    auth.mockResolvedValue({ user: sessionUser });

    const response = await me(new NextRequest(`${base}/me`));

    expect(response.status).toBe(200);
    const body = await bodyOf(response);
    expect(body.data).toEqual({ user: profile });
    expect(JSON.stringify(body)).not.toMatch(/token/);
  });
});
