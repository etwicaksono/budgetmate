import type { NextRequest, NextResponse } from 'next/server';

// Cookie names are fixed so client code, server code, and tests share one contract.
export const ACCESS_TOKEN_COOKIE = 'budgetmate_access';
export const REFRESH_TOKEN_COOKIE = 'budgetmate_refresh';

// The refresh cookie is only sent to the auth API (refresh/logout), never to
// the rest of the application or to page requests.
export const AUTH_API_PATH = '/api/v1/auth';

const ACCESS_COOKIE_MAX_AGE = 24 * 60 * 60; // 24h, matches the access token TTL
const REFRESH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60; // 7d, matches the refresh token TTL

interface CookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: 'lax';
  path: string;
  maxAge: number;
}

// host-only (no Domain attribute), httpOnly, SameSite=Lax, Secure in production.
function cookieOptions(path: string, maxAge: number): CookieOptions {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path,
    maxAge,
  };
}

export interface AuthCookieTokens {
  accessToken: string;
  refreshToken?: string;
}

// Attach the auth cookies to a response. The refresh cookie is only rewritten
// when a new refresh token was issued (login/register/refresh).
export function setAuthCookies(response: NextResponse, tokens: AuthCookieTokens): void {
  response.cookies.set({
    name: ACCESS_TOKEN_COOKIE,
    value: tokens.accessToken,
    ...cookieOptions('/', ACCESS_COOKIE_MAX_AGE),
  });
  if (tokens.refreshToken !== undefined) {
    response.cookies.set({
      name: REFRESH_TOKEN_COOKIE,
      value: tokens.refreshToken,
      ...cookieOptions(AUTH_API_PATH, REFRESH_COOKIE_MAX_AGE),
    });
  }
}

// Expire both cookies using the same attributes used to set them.
export function clearAuthCookies(response: NextResponse): void {
  response.cookies.set({ name: ACCESS_TOKEN_COOKIE, value: '', ...cookieOptions('/', 0) });
  response.cookies.set({ name: REFRESH_TOKEN_COOKIE, value: '', ...cookieOptions(AUTH_API_PATH, 0) });
}

export function readCookie(request: NextRequest, name: string): string | null {
  const value = request.cookies.get(name)?.value;
  return value ? value : null;
}

// Tokens are read from cookies only; the Authorization header is not a transport.
export function readAccessToken(request: NextRequest): string | null {
  return readCookie(request, ACCESS_TOKEN_COOKIE);
}

export function readRefreshToken(request: NextRequest): string | null {
  return readCookie(request, REFRESH_TOKEN_COOKIE);
}
