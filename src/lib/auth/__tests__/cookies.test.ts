import { NextRequest, NextResponse } from 'next/server';

import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  clearAuthCookies,
  readAccessToken,
  readRefreshToken,
  setAuthCookies,
} from '../cookies';

const originalNodeEnv = process.env.NODE_ENV;

function setCookieHeaders(response: NextResponse): string[] {
  return response.headers.getSetCookie();
}

afterAll(() => {
  Object.assign(process.env, { NODE_ENV: originalNodeEnv });
});

describe('setAuthCookies', () => {
  test('sets httpOnly, host-only, SameSite=Lax cookies on their own paths', () => {
    Object.assign(process.env, { NODE_ENV: 'production' });
    const response = NextResponse.json({ ok: true });

    setAuthCookies(response, { accessToken: 'access-value', refreshToken: 'refresh-value' });

    const [access, refresh] = setCookieHeaders(response);
    expect(access).toMatch(new RegExp(`^${ACCESS_TOKEN_COOKIE}=access-value; Path=/; `));
    expect(access).toContain('HttpOnly');
    expect(access).toContain('Secure');
    expect(access).toContain('SameSite=lax');
    expect(access).toContain(`Max-Age=${24 * 60 * 60}`);
    expect(access).not.toContain('Domain=');
    expect(refresh).toMatch(new RegExp(`^${REFRESH_TOKEN_COOKIE}=refresh-value; Path=/api/v1/auth; `));
    expect(refresh).toContain('HttpOnly');
    expect(refresh).toContain('Secure');
    expect(refresh).toContain('SameSite=lax');
    expect(refresh).toContain(`Max-Age=${7 * 24 * 60 * 60}`);
  });

  test('omits Secure outside production but keeps HttpOnly and SameSite', () => {
    Object.assign(process.env, { NODE_ENV: 'development' });
    const response = NextResponse.json({ ok: true });

    setAuthCookies(response, { accessToken: 'access-value', refreshToken: 'refresh-value' });

    const [access] = setCookieHeaders(response);
    expect(access).toContain('HttpOnly');
    expect(access).not.toContain('Secure');
    expect(access).toContain('SameSite=lax');
  });
});

describe('clearAuthCookies', () => {
  test('expires both cookies with the same attributes used to set them', () => {
    Object.assign(process.env, { NODE_ENV: 'production' });
    const response = NextResponse.json({ ok: true });

    clearAuthCookies(response);

    const cookies = setCookieHeaders(response);
    expect(cookies).toHaveLength(2);
    expect(cookies[0]).toMatch(new RegExp(`^${ACCESS_TOKEN_COOKIE}=; Path=/; `));
    expect(cookies[1]).toMatch(new RegExp(`^${REFRESH_TOKEN_COOKIE}=; Path=/api/v1/auth; `));
    for (const cookie of cookies) {
      expect(cookie).toContain('Max-Age=0');
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('Secure');
      expect(cookie).toContain('SameSite=lax');
    }
  });
});

describe('reading tokens', () => {
  test('reads tokens from cookies only and ignores an Authorization header', () => {
    const request = new NextRequest('http://localhost/api/v1/accounts', {
      headers: { cookie: `${ACCESS_TOKEN_COOKIE}=cookie-access; ${REFRESH_TOKEN_COOKIE}=cookie-refresh`, authorization: 'Bearer legacy' },
    });

    expect(readAccessToken(request)).toBe('cookie-access');
    expect(readRefreshToken(request)).toBe('cookie-refresh');
  });

  test('returns null when the cookie is absent', () => {
    const request = new NextRequest('http://localhost/api/v1/accounts', { headers: { authorization: 'Bearer legacy' } });

    expect(readAccessToken(request)).toBeNull();
    expect(readRefreshToken(request)).toBeNull();
  });
});
