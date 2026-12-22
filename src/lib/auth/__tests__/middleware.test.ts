/**
 * Auth middleware tests.
 *
 * Prisma and JWT verification are mocked: these check the orchestration inside
 * requireAuth / requireAIAuth / optionalAuth (cookie-only transport, which DB
 * fields are read, how the result is mapped, which error code is returned).
 * They do NOT run against a real database and do not sign real tokens.
 */
import { NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from '../cookies';
import { verifyAccessToken, type IssuedTokenPayload } from '../jwt';
import { optionalAuth, requireAIAuth, requireAuth } from '../middleware';

jest.mock('@/lib/db/prisma', () => ({
  prisma: { user: { findUnique: jest.fn() } },
}));
jest.mock('@/lib/auth/jwt', () => ({
  verifyAccessToken: jest.fn(),
}));

const findUser = jest.mocked(prisma.user.findUnique);
const verifyToken = jest.mocked(verifyAccessToken);

const request = (cookie = `${ACCESS_TOKEN_COOKIE}=synthetic-token`) =>
  new NextRequest('http://localhost/api/v1/accounts', {
    headers: cookie ? { cookie } : {},
  });
const dbUser = {
  id: 'user-1',
  email: 'user@example.com',
  username: 'user',
  email_verified: false,
  full_name: 'User One',
  timezone: 'Asia/Jakarta',
  has_ai_access: false,
};
const expectedUser = {
  user_id: 'user-1',
  email: 'user@example.com',
  username: 'user',
  full_name: 'User One',
  timezone: 'Asia/Jakarta',
  has_ai_access: false,
};
const tokenPayload: IssuedTokenPayload = { user_id: 'user-1', email: 'user@example.com', username: 'user', typ: 'access', jti: 'jti-1' };

async function errorCode(response: Response) {
  const body = (await response.json()) as { error: { code: string } };
  return body.error.code;
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe('requireAuth', () => {
  test('returns AUTH_REQUIRED when the access cookie is missing, even with a Bearer header', async () => {
    const result = await requireAuth(
      new NextRequest('http://localhost/api/v1/accounts', { headers: { authorization: 'Bearer legacy' } })
    );

    expect('error' in result && (await errorCode(result.error))).toBe('AUTH_REQUIRED');
    expect(result).toMatchObject({ error: expect.objectContaining({ status: 401 }) });
    expect(verifyToken).not.toHaveBeenCalled();
    expect(findUser).not.toHaveBeenCalled();
  });

  test('does not accept the refresh cookie as an access token', async () => {
    const result = await requireAuth(request(`${REFRESH_TOKEN_COOKIE}=synthetic-token`));

    expect('error' in result && (await errorCode(result.error))).toBe('AUTH_REQUIRED');
    expect(verifyToken).not.toHaveBeenCalled();
  });

  test('verifies the cookie token and maps the database user, including the latest has_ai_access flag', async () => {
    verifyToken.mockResolvedValue(tokenPayload);
    findUser.mockResolvedValue({ ...dbUser, has_ai_access: true } as never);

    const result = await requireAuth(request());

    expect(verifyToken).toHaveBeenCalledWith('synthetic-token');
    expect(findUser).toHaveBeenCalledWith({
      where: { id: 'user-1', deleted_at: null },
      select: {
        id: true,
        email: true,
        username: true,
        email_verified: true,
        full_name: true,
        timezone: true,
        has_ai_access: true,
      },
    });
    expect(result).toEqual({ user: { ...expectedUser, has_ai_access: true } });
  });

  test('returns USER_NOT_FOUND when the user is deleted or missing', async () => {
    verifyToken.mockResolvedValue(tokenPayload);
    findUser.mockResolvedValue(null);

    const result = await requireAuth(request());

    expect('error' in result && (await errorCode(result.error))).toBe('USER_NOT_FOUND');
  });

  test('returns TOKEN_EXPIRED for an expired token', async () => {
    const expired = new Error('Access token has expired');
    expired.name = 'TokenExpiredError';
    verifyToken.mockRejectedValue(expired);

    const result = await requireAuth(request());

    expect('error' in result && (await errorCode(result.error))).toBe('TOKEN_EXPIRED');
  });

  test('returns TOKEN_INVALID for a malformed or badly signed token', async () => {
    const invalid = new Error('Invalid access token');
    invalid.name = 'JsonWebTokenError';
    verifyToken.mockRejectedValue(invalid);

    const result = await requireAuth(request());

    expect('error' in result && (await errorCode(result.error))).toBe('TOKEN_INVALID');
  });
});

describe('requireAIAuth', () => {
  test('denies AI_ACCESS_DENIED (403) when has_ai_access is false', async () => {
    verifyToken.mockResolvedValue(tokenPayload);
    findUser.mockResolvedValue(dbUser as never);

    const result = await requireAIAuth(request());

    expect('error' in result && result.error.status).toBe(403);
    expect('error' in result && (await errorCode(result.error))).toBe('AI_ACCESS_DENIED');
  });

  test('passes the authenticated user through when has_ai_access is true', async () => {
    verifyToken.mockResolvedValue(tokenPayload);
    findUser.mockResolvedValue({ ...dbUser, has_ai_access: true } as never);

    const result = await requireAIAuth(request());

    expect(result).toEqual({ user: { ...expectedUser, has_ai_access: true } });
  });

  test('propagates authentication errors without touching the database twice', async () => {
    const result = await requireAIAuth(request(''));

    expect('error' in result && (await errorCode(result.error))).toBe('AUTH_REQUIRED');
    expect(findUser).not.toHaveBeenCalled();
  });
});

describe('optionalAuth', () => {
  test('returns null when there is no cookie', async () => {
    await expect(optionalAuth(request(''))).resolves.toBeNull();
  });

  test('returns the user with the AI access flag', async () => {
    verifyToken.mockResolvedValue(tokenPayload);
    findUser.mockResolvedValue({ ...dbUser, has_ai_access: true } as never);

    await expect(optionalAuth(request())).resolves.toEqual({ ...expectedUser, has_ai_access: true });
  });

  test('returns null when the token is invalid', async () => {
    verifyToken.mockRejectedValue(new Error('Invalid access token'));

    await expect(optionalAuth(request())).resolves.toBeNull();
  });
});
