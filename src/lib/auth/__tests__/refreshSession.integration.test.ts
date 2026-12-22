/**
 * Opt-in PostgreSQL tests. No migrations, reset, or seed are run here.
 * AUTH_DATABASE_TESTS=1 and an explicit local finance_app DATABASE_URL are required.
 * Only users created by this suite are removed; their sessions cascade on delete.
 */
import type { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';

const integration = process.env['AUTH_DATABASE_TESTS'] === '1' ? describe : describe.skip;

integration('refresh sessions with real PostgreSQL transactions', () => {
  let db: PrismaClient;
  let sessions: typeof import('../refreshSession');
  let register: typeof import('../../../../app/api/v1/auth/register/route');
  const fixtureIds: string[] = [];
  const previous = {
    access: process.env['JWT_ACCESS_SECRET'],
    refresh: process.env['JWT_REFRESH_SECRET'],
    origin: process.env['NEXT_PUBLIC_APP_URL'],
  };

  beforeAll(async () => {
    const url = new URL(process.env['DATABASE_URL'] ?? '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || url.port !== '5432' || url.pathname !== '/finance_app') {
      throw new Error('Integration tests require the explicitly authorized local finance_app database');
    }
    process.env['JWT_ACCESS_SECRET'] = 'integration-only-access-secret-not-for-production';
    process.env['JWT_REFRESH_SECRET'] = 'integration-only-refresh-secret-not-for-production';
    process.env['NEXT_PUBLIC_APP_URL'] = 'http://localhost:3000';
    const { PrismaClient: Client } = await import('@prisma/client');
    const { PrismaPg } = await import('@prisma/adapter-pg');
    db = new Client({ adapter: new PrismaPg({ connectionString: url.toString() }), transactionOptions: { timeout: 30_000 } });
    // Inject a real, disposable local connection. No Prisma operations are mocked.
    jest.doMock('@/lib/db/prisma', () => ({ prisma: db }));
    sessions = await import('../refreshSession');
    register = await import('../../../../app/api/v1/auth/register/route');
    await db.$connect();
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    if (db) {
      try {
        if (fixtureIds.length) await db.user.deleteMany({ where: { id: { in: fixtureIds } } });
      } finally {
        await db.$disconnect();
      }
    }
    for (const [name, value] of Object.entries({ JWT_ACCESS_SECRET: previous.access, JWT_REFRESH_SECRET: previous.refresh, NEXT_PUBLIC_APP_URL: previous.origin })) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  async function fixture() {
    const id = randomUUID();
    fixtureIds.push(id);
    return db.user.create({ data: { id, email: `auth-test-${id}@example.invalid`, username: `auth_${id.replace(/-/g, '').slice(0, 12)}`, password_hash: 'test-only-not-a-login-hash' } });
  }

  async function active(userId: string, familyId?: string) {
    return db.refreshSession.count({ where: { user_id: userId, ...(familyId ? { family_id: familyId } : {}), revoked_at: null } });
  }

  test('rotates the hash, preserves its family, and revokes the predecessor', async () => {
    const user = await fixture();
    const pair = await sessions.createRefreshSession(user);
    const original = await db.refreshSession.findUniqueOrThrow({ where: { token_hash: sessions.hashRefreshToken(pair.refreshToken) } });
    const result = await sessions.rotateRefreshSession(pair.refreshToken);
    expect(result.status).toBe('rotated');
    if (result.status !== 'rotated') throw new Error('Rotation rejected');
    const successor = await db.refreshSession.findUniqueOrThrow({ where: { token_hash: sessions.hashRefreshToken(result.refreshToken) } });
    expect(successor.family_id).toBe(original.family_id);
    expect(successor.token_hash).not.toBe(result.refreshToken);
    expect((await db.refreshSession.findUniqueOrThrow({ where: { id: original.id } })).replaced_by_jti).toBe(successor.jti);
    expect(await active(user.id)).toBe(1);
  });

  test('replay commits family revocation without revoking other families or users', async () => {
    const user = await fixture();
    const other = await fixture();
    const first = await sessions.createRefreshSession(user);
    await sessions.createRefreshSession(user);
    await sessions.createRefreshSession(other);
    await sessions.rotateRefreshSession(first.refreshToken);
    expect(await sessions.rotateRefreshSession(first.refreshToken)).toEqual({ status: 'rejected', code: 'TOKEN_REUSED' });
    expect(await active(user.id)).toBe(1);
    expect(await active(other.id)).toBe(1);
  });

  test('two concurrent rotations have one winner and commit replay revocation', async () => {
    const user = await fixture();
    const pair = await sessions.createRefreshSession(user);
    const results = await Promise.all([sessions.rotateRefreshSession(pair.refreshToken), sessions.rotateRefreshSession(pair.refreshToken)]);
    expect(results.filter(result => result.status === 'rotated')).toHaveLength(1);
    expect(results).toContainEqual({ status: 'rejected', code: 'TOKEN_REUSED' });
    expect(await active(user.id)).toBe(0);
  });

  test('logout with a rotated predecessor revokes its successor', async () => {
    const user = await fixture();
    const pair = await sessions.createRefreshSession(user);
    await sessions.rotateRefreshSession(pair.refreshToken);
    expect(await sessions.revokeRefreshSession(pair.refreshToken)).toBe('revoked');
    expect(await active(user.id)).toBe(0);
  });

  test.each([0, 1, 2])('concurrent logout and rotation leave no active successor (run %s)', async () => {
    const user = await fixture();
    const pair = await sessions.createRefreshSession(user);
    const results = await Promise.all([sessions.rotateRefreshSession(pair.refreshToken), sessions.revokeRefreshSession(pair.refreshToken)]);
    expect(results[1]).toBe('revoked');
    expect(await active(user.id)).toBe(0);
  });

  test('a real successor unique violation rolls back predecessor revocation', async () => {
    const user = await fixture();
    const pair = await sessions.createRefreshSession(user);
    const original = await db.refreshSession.findUniqueOrThrow({ where: { token_hash: sessions.hashRefreshToken(pair.refreshToken) } });
    // Spy on the actual CommonJS export, not TypeScript's readonly namespace wrapper.
    const crypto = jest.requireActual<typeof import('node:crypto')>('node:crypto');
    const rng = jest.spyOn(crypto, 'randomUUID').mockReturnValue(original.jti as ReturnType<typeof randomUUID>);
    try {
      await expect(sessions.rotateRefreshSession(pair.refreshToken)).rejects.toMatchObject({ code: 'P2002' });
    } finally {
      rng.mockRestore();
    }
    const unchanged = await db.refreshSession.findUniqueOrThrow({ where: { id: original.id } });
    expect(unchanged.revoked_at).toBeNull();
    expect(unchanged.replaced_by_jti).toBeNull();
    expect(await active(user.id)).toBe(1);
    expect((await sessions.rotateRefreshSession(pair.refreshToken)).status).toBe('rotated');
  });

  test('register rolls back user and defaults when session signing fails', async () => {
    const suffix = randomUUID().replace(/-/g, '').slice(0, 10);
    const email = `auth-rollback-${suffix}@example.invalid`;
    const secret = process.env['JWT_REFRESH_SECRET'];
    delete process.env['JWT_REFRESH_SECRET'];
    try {
      const response = await register.POST(new NextRequest('http://localhost:3000/api/v1/auth/register', {
        method: 'POST', headers: { origin: 'http://localhost:3000', 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, username: `rollback_${suffix}`, password: 'IntegrationTest123!' }),
      }));
      expect(response.status).toBe(500);
      expect(response.headers.get('set-cookie')).toBeNull();
      expect(await db.user.count({ where: { email } })).toBe(0);
    } finally {
      if (secret !== undefined) process.env['JWT_REFRESH_SECRET'] = secret;
      // Defensive cleanup is narrowly scoped to this unique fixture email.
      await db.user.deleteMany({ where: { email } });
    }
  });
});
