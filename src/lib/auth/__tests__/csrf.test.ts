/**
 * CSRF gate: exact trusted Origin + Fetch Metadata, fail-closed for every
 * mutating /api request.
 */
import { NextRequest, NextResponse } from 'next/server';

import { checkCsrf, getTrustedOrigins, isMutatingApiRequest } from '../csrf';
import { proxy } from '../../../../proxy';

const api = (method: string, path = '/api/v1/auth/login', headers: Record<string, string> = {}) =>
  new NextRequest(`http://budgetmate.local${path}`, { method, headers });

const trustedEnv = {
  NODE_ENV: 'production',
  NEXT_PUBLIC_APP_URL: 'https://budgetmate.example, https://alt.budgetmate.example/',
} as NodeJS.ProcessEnv;
const codeOf = (response: NextResponse | null) => (response ? (response.json() as Promise<{ error: { code: string } }>).then((b) => b.error.code) : null);

describe('trusted origins', () => {
  test('parses the configured comma-separated list and strips trailing slashes', () => {
    expect(getTrustedOrigins(trustedEnv)).toEqual(['https://budgetmate.example', 'https://alt.budgetmate.example']);
  });

  test('falls back to localhost:3000 only outside production', () => {
    expect(getTrustedOrigins({ NODE_ENV: 'development' })).toEqual(['http://localhost:3000']);
  });

  test('is empty (fail-closed) in production without configuration', () => {
    expect(getTrustedOrigins({ NODE_ENV: 'production' })).toEqual([]);
  });

  test('ignores values that are not http(s) origins', () => {
    expect(getTrustedOrigins({ NODE_ENV: 'production', NEXT_PUBLIC_APP_URL: 'javascript:alert(1), ftp://x' })).toEqual([]);
  });
});

describe('isMutatingApiRequest', () => {
  test('matches POST/PUT/PATCH/DELETE under /api only', () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(isMutatingApiRequest(api(method, '/api/v1/backup/import'))).toBe(true);
      expect(isMutatingApiRequest(api(method, '/api/ai/sessions'))).toBe(true);
    }
    expect(isMutatingApiRequest(api('GET', '/api/v1/auth/me'))).toBe(false);
    expect(isMutatingApiRequest(api('HEAD', '/api/v1/auth/me'))).toBe(false);
    expect(isMutatingApiRequest(api('POST', '/dashboard'))).toBe(false);
  });
});

describe('checkCsrf', () => {
  test('lets safe methods and non-API requests through without an Origin', () => {
    expect(checkCsrf(api('GET', '/api/v1/auth/me'), trustedEnv)).toBeNull();
    expect(checkCsrf(api('POST', '/dashboard'), trustedEnv)).toBeNull();
  });

  test('rejects a mutating API request without an Origin header', async () => {
    const response = checkCsrf(api('POST', '/api/v1/backup/import'), trustedEnv);
    expect(response?.status).toBe(403);
    expect(await codeOf(response)).toBe('CSRF_REJECTED');
  });

  test('rejects untrusted, cross-site, and null Origins', async () => {
    for (const origin of ['https://evil.example', 'null', 'https://budgetmate.example.evil.example', 'https://budgetmate.example/path']) {
      const response = checkCsrf(api('POST', '/api/v1/auth/register', { origin }), trustedEnv);
      expect(await codeOf(response)).toBe('CSRF_REJECTED');
    }
  });

  test('accepts an exactly trusted Origin', () => {
    expect(checkCsrf(api('POST', '/api/v1/auth/login', { origin: 'https://budgetmate.example' }), trustedEnv)).toBeNull();
    expect(checkCsrf(api('DELETE', '/api/v1/auth/sessions/1', { origin: 'https://alt.budgetmate.example' }), trustedEnv)).toBeNull();
  });

  test('fails closed in production when no trusted origin is configured', async () => {
    const response = checkCsrf(api('POST', '/api/v1/auth/login', { origin: 'http://localhost:3000' }), { NODE_ENV: 'production' });
    expect(await codeOf(response)).toBe('CSRF_REJECTED');
  });

  test('rejects cross-site Fetch Metadata even when the Origin is trusted', async () => {
    const headers = { origin: 'https://budgetmate.example', 'sec-fetch-site': 'cross-site' };
    expect(await codeOf(checkCsrf(api('POST', '/api/v1/auth/logout', headers), trustedEnv))).toBe('CSRF_REJECTED');
  });

  test('rejects browser navigations targeting the API', async () => {
    const headers = { origin: 'https://budgetmate.example', 'sec-fetch-site': 'same-origin', 'sec-fetch-mode': 'navigate' };
    expect(await codeOf(checkCsrf(api('POST', '/api/v1/auth/logout', headers), trustedEnv))).toBe('CSRF_REJECTED');
  });

  test('accepts same-origin Fetch Metadata with a trusted Origin', () => {
    const headers = { origin: 'https://budgetmate.example', 'sec-fetch-site': 'same-origin', 'sec-fetch-mode': 'cors' };
    expect(checkCsrf(api('POST', '/api/v1/auth/logout', headers), trustedEnv)).toBeNull();
  });

  test('does not trust the Host header as an implicit origin', async () => {
    const response = checkCsrf(api('POST', '/api/v1/auth/login', { origin: 'http://budgetmate.local' }), trustedEnv);
    expect(await codeOf(response)).toBe('CSRF_REJECTED');
  });
});

describe('proxy', () => {
  test('blocks mutating API requests that fail the CSRF gate', async () => {
    const response = proxy(new NextRequest('http://localhost/api/v1/auth/login', { method: 'POST' }));
    expect(response.status).toBe(403);
    expect(await codeOf(response as NextResponse)).toBe('CSRF_REJECTED');
  });

  test('lets API requests with a trusted dev Origin continue to the route', () => {
    const response = proxy(
      new NextRequest('http://localhost/api/v1/auth/login', { method: 'POST', headers: { origin: 'http://localhost:3000' } })
    );
    expect(response.headers.get('x-middleware-next')).toBe('1');
  });

  test('keeps serving demo screenshots instead of the private originals', () => {
    const response = proxy(new NextRequest('http://localhost/images/Dashboard-screen.png'));

    expect(response.headers.get('x-middleware-next')).toBeNull();
    expect(response.headers.get('x-middleware-rewrite')).toContain('/images/demo/dashboard.webp');
  });
});
