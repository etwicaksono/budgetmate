import { expect, test } from '@playwright/test';

/**
 * Cookie/CSRF transport contract through the real Next.js pipeline (proxy +
 * route handlers). No login, database connection, or migration is required:
 * every request here stops before any database access.
 */

// The proxy gate trusts NEXT_PUBLIC_APP_URL. Outside production the default is
// http://localhost:3000; set PLAYWRIGHT_TRUSTED_ORIGIN when the local
// environment configures a different one.
const TRUSTED_ORIGIN = process.env['PLAYWRIGHT_TRUSTED_ORIGIN'] ?? new URL(process.env['PLAYWRIGHT_BASE_URL'] ?? `http://127.0.0.1:${process.env['PLAYWRIGHT_PORT'] ?? '3100'}`).origin;

const errorCode = async (response: { json(): Promise<unknown> }) => {
  const body = (await response.json().catch(() => ({}))) as { error?: { code?: string } };
  return body.error?.code;
};

test('mutating API requests without an Origin header are rejected by the CSRF gate', async ({ request }) => {
  for (const path of ['/api/v1/auth/login', '/api/v1/auth/refresh', '/api/v1/auth/logout', '/api/v1/backup/import', '/api/ai/sessions']) {
    const response = await request.post(path, { data: {} });
    expect(response.status(), path).toBe(403);
    expect(await errorCode(response), path).toBe('CSRF_REJECTED');
  }
});

test('cross-site Origins and Fetch Metadata are rejected even for a trusted origin', async ({ request }) => {
  const crossOrigin = await request.post('/api/v1/auth/login', {
    data: {},
    headers: { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'cors' },
  });
  expect(crossOrigin.status()).toBe(403);
  expect(await errorCode(crossOrigin)).toBe('CSRF_REJECTED');

  const nullOrigin = await request.post('/api/v1/auth/register', {
    data: {},
    headers: { origin: 'null', 'sec-fetch-site': 'cross-site' },
  });
  expect(nullOrigin.status()).toBe(403);
});

test('a trusted same-origin request reaches the route handler', async ({ request }) => {
  const response = await request.post('/api/v1/auth/login', {
    data: {},
    headers: { origin: TRUSTED_ORIGIN, 'sec-fetch-site': 'same-origin', 'sec-fetch-mode': 'cors' },
  });

  // Past the CSRF gate; the handler answers with validation before touching the DB.
  expect(response.status()).toBe(400);
  expect(await errorCode(response)).toBe('VALIDATION_ERROR');
});

test('GET /api/v1/auth/me without cookies is AUTH_REQUIRED and never returns tokens', async ({ request }) => {
  const response = await request.get('/api/v1/auth/me');

  expect(response.status()).toBe(401);
  const body = (await response.json()) as { error?: { code?: string } };
  expect(body.error?.code).toBe('AUTH_REQUIRED');
  expect(JSON.stringify(body)).not.toMatch(/access_token|refresh_token/);
});

test('refresh without a refresh cookie is rejected and expires both auth cookies', async ({ request }) => {
  const response = await request.post('/api/v1/auth/refresh', {
    data: { refresh_token: 'legacy-body-token' },
    headers: { origin: TRUSTED_ORIGIN },
  });

  expect(response.status()).toBe(401);
  expect(await errorCode(response)).toBe('INVALID_TOKEN');

  const setCookies = response.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie').map((h) => h.value);
  expect(setCookies).toHaveLength(2);
  const access = setCookies.find((c) => c.startsWith('budgetmate_access='));
  const refresh = setCookies.find((c) => c.startsWith('budgetmate_refresh='));
  expect(access).toContain('Path=/');
  expect(access).toContain('HttpOnly');
  expect(access).toContain('SameSite=lax');
  expect(access).toContain('Max-Age=0');
  expect(access).not.toContain('Domain=');
  expect(refresh).toContain('Path=/api/v1/auth');
  expect(refresh).toContain('HttpOnly');
  expect(refresh).toContain('SameSite=lax');
  expect(refresh).toContain('Max-Age=0');
});
