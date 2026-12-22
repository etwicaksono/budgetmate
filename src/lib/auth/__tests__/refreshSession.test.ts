/**
 * Refresh-session rotation. Prisma is mocked with a transaction that hands the
 * handler a fake client; jose signing/verification is real and uses explicit
 * fake secrets. These check orchestration (guarded update, family revocation,
 * rollback on insert failure) — they do NOT prove PostgreSQL isolation semantics.
 */
import { createHash } from 'crypto';

import { prisma } from '@/lib/db/prisma';
import { verifyRefreshToken } from '../jwt';
import { createRefreshSession, hashRefreshToken, revokeRefreshSession, rotateRefreshSession } from '../refreshSession';

jest.mock('@/lib/db/prisma', () => ({
  prisma: {
    refreshSession: { create: jest.fn(), updateMany: jest.fn() },
    $transaction: jest.fn(),
  },
}));

const db = jest.mocked(prisma);
const tx = {
  refreshSession: { findUnique: jest.fn(), updateMany: jest.fn(), create: jest.fn() },
  user: { findUnique: jest.fn() },
  // Prisma tagged-template raw query: (template strings, ...bound values)
  $queryRaw: jest.fn(),
};
const txPrisma = tx as unknown as Parameters<Parameters<typeof db.$transaction>[0]>[0];

// Every mutation of one family must run behind this transaction-scoped lock.
const lockSql = () => tx.$queryRaw.mock.calls[0]?.[0].join('?') ?? '';
const lockKeys = () => tx.$queryRaw.mock.calls.map((call) => call.slice(1));
const orderOf = (mock: { mock: { invocationCallOrder: number[] } }) => mock.mock.invocationCallOrder[0] ?? 0;

const SECRET_NAMES = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'] as const;
const originalEnv: Partial<Record<(typeof SECRET_NAMES)[number], string | undefined>> = {};
// Token verification checks expiry against the real clock, so the shared clock
// must not be pinned to a fixed past date: its 7-day tokens would read as expired.
const now = new Date();
const DAY_MS = 24 * 60 * 60 * 1000;

const dbUser = {
  id: 'user-1',
  email: 'user@example.com',
  username: 'user',
  full_name: 'User One',
  timezone: 'Asia/Jakarta',
  has_ai_access: true,
};

const dbUserIds = { user_id: 'user-1', email: 'user@example.com', username: 'user' };

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 'session-1',
  user_id: 'user-1',
  family_id: 'family-1',
  jti: 'jti-1',
  token_hash: 'hash-1',
  expires_at: new Date(now.getTime() + DAY_MS),
  revoked_at: null,
  replaced_by_jti: null,
  created_at: new Date(now.getTime() - DAY_MS),
  ...overrides,
});

beforeAll(() => {
  for (const name of SECRET_NAMES) {
    originalEnv[name] = process.env[name];
    process.env[name] = `test-only-${name.toLowerCase()}-secret`;
  }
});

afterAll(() => {
  for (const name of SECRET_NAMES) {
    if (originalEnv[name] === undefined) delete process.env[name];
    else process.env[name] = originalEnv[name];
  }
});

beforeEach(() => {
  jest.resetAllMocks();
  db.$transaction.mockImplementation(async (fn) => fn(txPrisma));
  tx.refreshSession.updateMany.mockResolvedValue({ count: 1 });
});

describe('hashRefreshToken', () => {
  test('stores only the SHA-256 hex digest of the raw token', () => {
    expect(hashRefreshToken('raw-token')).toBe(createHash('sha256').update('raw-token').digest('hex'));
    expect(hashRefreshToken('raw-token')).toHaveLength(64);
  });
});

describe('createRefreshSession', () => {
  test('persists only the token hash with its jti and returns the raw pair', async () => {
    db.refreshSession.create.mockResolvedValue({} as never);

    const tokens = await createRefreshSession(dbUser, now);
    expect(tokens.refreshToken.length).toBeGreaterThan(50);
    expect(tokens.accessToken).not.toBe(tokens.refreshToken);
    const stored = db.refreshSession.create.mock.calls[0]?.[0].data;
    expect(stored).toMatchObject({ user_id: 'user-1', expires_at: new Date(now.getTime() + 7 * DAY_MS) });
    expect(stored?.token_hash).toBe(hashRefreshToken(tokens.refreshToken));
    expect(stored?.token_hash).not.toContain(tokens.refreshToken);
    const payload = await verifyRefreshToken(tokens.refreshToken);
    expect(stored?.jti).toBe(payload.jti);
    expect(stored?.family_id).toBe(payload.jti);
    expect(JSON.stringify(stored)).not.toContain(tokens.refreshToken);
  });

  test('uses the injected transaction client instead of opening a nested transaction', async () => {
    const tokens = await createRefreshSession(dbUser, now, txPrisma);

    expect(tx.refreshSession.create).toHaveBeenCalledWith({ data: expect.objectContaining({ user_id: 'user-1' }) });
    expect(db.refreshSession.create).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(await verifyRefreshToken(tokens.refreshToken)).toMatchObject({ user_id: 'user-1' });
  });
});

describe('family lock', () => {
  const expectFamilyLock = (userId: string, familyId: string) => {
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    const sql = lockSql();
    expect(sql).toContain('pg_advisory_xact_lock');
    expect(sql).toContain('hashtextextended');
    // Prisma cannot deserialize PostgreSQL's void return type without a cast.
    expect(sql).toContain('::text');
    // Parameterized: the identifiers travel as a bound value, never in the SQL text.
    expect(sql).not.toContain(userId);
    expect(sql).not.toContain(familyId);
    const key = String(lockKeys()[0]?.[0]);
    expect(key).toContain(userId);
    expect(key).toContain(familyId);
  };

  test('normal rotation locks the family before re-reading and before any mutation', async () => {
    const issued = await createRefreshSession(dbUser, now);
    const stored = db.refreshSession.create.mock.calls[0]?.[0].data;
    tx.refreshSession.findUnique.mockResolvedValue(
      row({ jti: stored?.jti, token_hash: stored?.token_hash, family_id: stored?.family_id }) as never
    );
    tx.user.findUnique.mockResolvedValue(dbUser as never);
    tx.refreshSession.create.mockResolvedValue({} as never);

    const result = await rotateRefreshSession(issued.refreshToken, now);

    expect(result.status).toBe('rotated');
    expectFamilyLock('user-1', stored?.family_id ?? 'family-1');
    // lookup -> lock -> re-read -> mutate
    expect(tx.refreshSession.findUnique).toHaveBeenCalledTimes(2);
    expect(orderOf(tx.$queryRaw)).toBeGreaterThan(orderOf(tx.refreshSession.findUnique));
    expect(tx.refreshSession.findUnique.mock.invocationCallOrder[1]).toBeGreaterThan(orderOf(tx.$queryRaw));
    expect(orderOf(tx.refreshSession.updateMany)).toBeGreaterThan(orderOf(tx.$queryRaw));
    expect(orderOf(tx.refreshSession.create)).toBeGreaterThan(orderOf(tx.$queryRaw));
  });

  test.each([
    ['replay of an already revoked token', { revoked_at: new Date(now.getTime() - 1000) }],
    ['expired session', { expires_at: now }],
    ['deleted user', { deleted: true }],
  ])('%s takes the same family lock before revoking', async (_name, setup) => {
    const issued = await createRefreshSession(dbUser, now);
    const stored = db.refreshSession.create.mock.calls[0]?.[0].data;
    tx.refreshSession.findUnique.mockResolvedValue(
      row({ jti: stored?.jti, token_hash: stored?.token_hash, family_id: stored?.family_id, ...setup }) as never
    );
    tx.user.findUnique.mockResolvedValue((setup as { deleted?: boolean }).deleted ? null : (dbUser as never));

    const result = await rotateRefreshSession(issued.refreshToken, now);

    expect(result.status).toBe('rejected');
    expectFamilyLock('user-1', stored?.family_id ?? 'family-1');
    expect(orderOf(tx.refreshSession.updateMany)).toBeGreaterThan(orderOf(tx.$queryRaw));
  });

  test('a session rotated away between the lookup and the lock is rejected after the re-read', async () => {
    const issued = await createRefreshSession(dbUser, now);
    const stored = db.refreshSession.create.mock.calls[0]?.[0].data;
    tx.refreshSession.findUnique
      .mockResolvedValueOnce(row({ jti: stored?.jti, token_hash: stored?.token_hash, family_id: stored?.family_id }) as never)
      .mockResolvedValueOnce(null);

    const result = await rotateRefreshSession(issued.refreshToken, now);

    expect(result).toEqual({ status: 'rejected', code: 'INVALID_TOKEN' });
    expect(tx.refreshSession.updateMany).not.toHaveBeenCalled();
  });

  test('a replay path never throws: the family revocation is committed as a result', async () => {
    const issued = await createRefreshSession(dbUser, now);
    const stored = db.refreshSession.create.mock.calls[0]?.[0].data;
    tx.refreshSession.findUnique.mockResolvedValue(
      row({ jti: stored?.jti, token_hash: stored?.token_hash, family_id: stored?.family_id, revoked_at: now }) as never
    );

    await expect(rotateRefreshSession(issued.refreshToken, now)).resolves.toEqual({ status: 'rejected', code: 'TOKEN_REUSED' });
  });
});

describe('rotateRefreshSession', () => {
  test('rotates atomically: guarded revocation plus a successor in the same family', async () => {
    const issued = await createRefreshSession(dbUser, now);
    const stored = db.refreshSession.create.mock.calls[0]?.[0].data;
    tx.refreshSession.findUnique.mockResolvedValue({
      ...row({ jti: stored?.jti, token_hash: stored?.token_hash, family_id: stored?.family_id }),
    } as never);
    tx.refreshSession.updateMany.mockResolvedValue({ count: 1 });
    tx.user.findUnique.mockResolvedValue(dbUser as never);
    tx.refreshSession.create.mockResolvedValue({} as never);

    const result = await rotateRefreshSession(issued.refreshToken, now);

    expect(result.status).toBe('rotated');
    if (result.status !== 'rotated') throw new Error('expected rotation');
    const { id: _id, ...profile } = dbUser;
    expect(result.user).toEqual({ ...profile, user_id: 'user-1' });
    expect(result.refreshToken).not.toBe(issued.refreshToken);
    expect(await verifyRefreshToken(result.refreshToken)).toMatchObject({ user_id: 'user-1' });

    const [guard] = tx.refreshSession.updateMany.mock.calls[0] ?? [];
    expect(guard.where).toEqual({
      id: 'session-1',
      user_id: 'user-1',
      jti: stored?.jti,
      token_hash: stored?.token_hash,
      revoked_at: null,
      expires_at: { gt: now },
    });
    const successor = tx.refreshSession.create.mock.calls[0]?.[0].data;
    expect(successor).toMatchObject({
      user_id: 'user-1',
      family_id: stored?.family_id,
      token_hash: hashRefreshToken(result.refreshToken),
      expires_at: new Date(now.getTime() + 7 * DAY_MS),
    });
    expect(successor?.jti).not.toBe(stored?.jti);
    expect(guard.data).toMatchObject({ revoked_at: now, replaced_by_jti: successor?.jti });
  });

  test('a replayed (already revoked) token revokes the whole family of the same user and commits', async () => {
    const issued = await createRefreshSession(dbUser, now);
    const stored = db.refreshSession.create.mock.calls[0]?.[0].data;
    tx.refreshSession.findUnique.mockResolvedValue(
      row({ jti: stored?.jti, token_hash: stored?.token_hash, family_id: stored?.family_id, revoked_at: new Date(now.getTime() - 1000) }) as never
    );
    tx.refreshSession.updateMany.mockResolvedValue({ count: 2 });

    const result = await rotateRefreshSession(issued.refreshToken, now);

    expect(result).toEqual({ status: 'rejected', code: 'TOKEN_REUSED' });
    expect(tx.refreshSession.updateMany).toHaveBeenCalledWith({
      where: { user_id: 'user-1', family_id: stored?.family_id, revoked_at: null },
      data: { revoked_at: now },
    });
    expect(tx.refreshSession.create).not.toHaveBeenCalled();
  });

  test('the loser of a rotation race (guarded update count 0) commits the family revocation', async () => {
    const issued = await createRefreshSession(dbUser, now);
    const stored = db.refreshSession.create.mock.calls[0]?.[0].data;
    tx.refreshSession.findUnique.mockResolvedValue(
      row({ jti: stored?.jti, token_hash: stored?.token_hash, family_id: stored?.family_id }) as never
    );
    tx.refreshSession.updateMany.mockResolvedValueOnce({ count: 0 }).mockResolvedValueOnce({ count: 1 });
    tx.user.findUnique.mockResolvedValue(dbUser as never);

    const result = await rotateRefreshSession(issued.refreshToken, now);

    expect(result).toEqual({ status: 'rejected', code: 'TOKEN_REUSED' });
    expect(tx.refreshSession.updateMany).toHaveBeenLastCalledWith({
      where: { user_id: 'user-1', family_id: stored?.family_id, revoked_at: null },
      data: { revoked_at: now },
    });
    expect(tx.refreshSession.create).not.toHaveBeenCalled();
  });

  test('a failing successor insert rejects the transaction instead of reporting success', async () => {
    const issued = await createRefreshSession(dbUser, now);
    const stored = db.refreshSession.create.mock.calls[0]?.[0].data;
    tx.refreshSession.findUnique.mockResolvedValue(
      row({ jti: stored?.jti, token_hash: stored?.token_hash, family_id: stored?.family_id }) as never
    );
    tx.refreshSession.updateMany.mockResolvedValue({ count: 1 });
    tx.user.findUnique.mockResolvedValue(dbUser as never);
    tx.refreshSession.create.mockRejectedValue(new Error('unique violation'));

    await expect(rotateRefreshSession(issued.refreshToken, now)).rejects.toThrow('unique violation');

    // Only the guarded revocation ran; no successor and no success result.
    expect(tx.refreshSession.updateMany).toHaveBeenCalledTimes(1);
  });

  test('rejects a legacy stateless refresh token (signed, but no jti and no persisted session)', async () => {
    const { SignJWT } = await import('jose');
    const legacy = await new SignJWT({ ...dbUserIds })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt(now)
      .setExpirationTime(new Date(now.getTime() + DAY_MS))
      .sign(new TextEncoder().encode(process.env['JWT_REFRESH_SECRET']));

    const result = await rotateRefreshSession(legacy, now);

    expect(result).toEqual({ status: 'rejected', code: 'INVALID_TOKEN' });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  test('rejects a signed token whose jti has no persisted session', async () => {
    const issued = await createRefreshSession(dbUser, now);
    tx.refreshSession.findUnique.mockResolvedValue(null);

    const result = await rotateRefreshSession(issued.refreshToken, now);

    expect(result).toEqual({ status: 'rejected', code: 'INVALID_TOKEN' });
    expect(tx.refreshSession.updateMany).not.toHaveBeenCalled();
  });

  test('rejects a signed token bound to a different user than the stored session', async () => {
    const issued = await createRefreshSession(dbUser, now);
    const stored = db.refreshSession.create.mock.calls[0]?.[0].data;
    tx.refreshSession.findUnique.mockResolvedValue(
      row({ jti: stored?.jti, token_hash: stored?.token_hash, family_id: stored?.family_id, user_id: 'someone-else' }) as never
    );

    const result = await rotateRefreshSession(issued.refreshToken, now);

    expect(result).toEqual({ status: 'rejected', code: 'TOKEN_REUSED' });
    expect(tx.refreshSession.updateMany).toHaveBeenCalledWith({
      where: { user_id: 'someone-else', family_id: stored?.family_id, revoked_at: null },
      data: { revoked_at: now },
    });
  });

  test('rejects a token whose signature does not verify', async () => {
    const result = await rotateRefreshSession('not.a.jwt', now);

    expect(result).toEqual({ status: 'rejected', code: 'INVALID_TOKEN' });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  test('rejects an expired session and commits its revocation', async () => {
    const issued = await createRefreshSession(dbUser, now);
    const stored = db.refreshSession.create.mock.calls[0]?.[0].data;
    // Stored expiry in the past while the signature still verifies.
    tx.refreshSession.findUnique.mockResolvedValue(
      row({ jti: stored?.jti, token_hash: stored?.token_hash, family_id: stored?.family_id, expires_at: now }) as never
    );
    const later = new Date(now.getTime() + 1000);

    const result = await rotateRefreshSession(issued.refreshToken, later);

    expect(result).toEqual({ status: 'rejected', code: 'TOKEN_EXPIRED' });
    expect(tx.refreshSession.updateMany).toHaveBeenCalledWith({
      where: { id: 'session-1', user_id: 'user-1', revoked_at: null },
      data: { revoked_at: later },
    });
    expect(tx.refreshSession.create).not.toHaveBeenCalled();
  });

  test('rejects and revokes the family when the user has been deleted', async () => {
    const issued = await createRefreshSession(dbUser, now);
    const stored = db.refreshSession.create.mock.calls[0]?.[0].data;
    tx.refreshSession.findUnique.mockResolvedValue(
      row({ jti: stored?.jti, token_hash: stored?.token_hash, family_id: stored?.family_id }) as never
    );
    tx.user.findUnique.mockResolvedValue(null);

    const result = await rotateRefreshSession(issued.refreshToken, now);

    expect(result).toEqual({ status: 'rejected', code: 'USER_NOT_FOUND' });
    expect(tx.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-1', deleted_at: null },
      select: expect.objectContaining({ id: true, has_ai_access: true, timezone: true }),
    });
    expect(tx.refreshSession.updateMany).toHaveBeenCalledWith({
      where: { user_id: 'user-1', family_id: stored?.family_id, revoked_at: null },
      data: { revoked_at: now },
    });
    expect(tx.refreshSession.create).not.toHaveBeenCalled();
  });
});

describe('revokeRefreshSession', () => {
  // A was rotated to B (same user + family) before the user logs out with the
  // cookie that still holds A.
  async function rotatedFamily() {
    const issued = await createRefreshSession(dbUser, now);
    const stored = db.refreshSession.create.mock.calls[0]?.[0].data;
    tx.refreshSession.findUnique.mockResolvedValue(
      row({ jti: stored?.jti, token_hash: stored?.token_hash, family_id: stored?.family_id }) as never
    );
    tx.user.findUnique.mockResolvedValue(dbUser as never);
    tx.refreshSession.create.mockResolvedValue({} as never);
    const rotated = await rotateRefreshSession(issued.refreshToken, now);
    if (rotated.status !== 'rotated') throw new Error('expected rotation');
    tx.$queryRaw.mockClear();
    tx.refreshSession.findUnique.mockClear();
    tx.refreshSession.updateMany.mockClear();
    tx.refreshSession.findUnique.mockResolvedValue(
      row({ jti: stored?.jti, token_hash: stored?.token_hash, family_id: stored?.family_id, revoked_at: now }) as never
    );
    return { stale: issued.refreshToken, family_id: stored?.family_id ?? 'family-1', successor: rotated.refreshToken };
  }

  test('logout with an already rotated token revokes the successor and every other active session of the family', async () => {
    const { stale, family_id } = await rotatedFamily();
    tx.refreshSession.updateMany.mockResolvedValue({ count: 1 });

    await expect(revokeRefreshSession(stale, now)).resolves.toBe('revoked');

    expect(tx.refreshSession.findUnique).toHaveBeenCalledWith({ where: { token_hash: hashRefreshToken(stale) } });
    expectFamilyLock('user-1', family_id);
    expect(tx.refreshSession.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.refreshSession.updateMany).toHaveBeenCalledWith({
      where: { user_id: 'user-1', family_id, revoked_at: null },
      data: { revoked_at: now },
    });
  });

  test('looks the session up by hash even when the presented token itself is already revoked', async () => {
    await rotatedFamily();

    await revokeRefreshSession('expired-or-not', now);

    // The lookup is by hash only — no `revoked_at: null` filter.
    expect(tx.refreshSession.findUnique).toHaveBeenCalledWith({ where: { token_hash: hashRefreshToken('expired-or-not') } });
  });

  test('stays idempotent for an unknown session and never locks or mutates anything', async () => {
    tx.refreshSession.findUnique.mockResolvedValue(null);

    await expect(revokeRefreshSession('unknown', now)).resolves.toBe('not_found');
    await expect(revokeRefreshSession('unknown', now)).resolves.toBe('not_found');

    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(tx.refreshSession.updateMany).not.toHaveBeenCalled();
  });

  test('is idempotent when the family has no active session left', async () => {
    const issued = await createRefreshSession(dbUser, now);
    const stored = db.refreshSession.create.mock.calls[0]?.[0].data;
    tx.refreshSession.findUnique.mockResolvedValue(
      row({ jti: stored?.jti, token_hash: stored?.token_hash, family_id: stored?.family_id, revoked_at: now }) as never
    );
    tx.refreshSession.updateMany.mockResolvedValue({ count: 0 });

    await expect(revokeRefreshSession(issued.refreshToken, now)).resolves.toBe('revoked');
  });

  test('propagates a failing revocation so the transaction rolls back instead of reporting success', async () => {
    const issued = await createRefreshSession(dbUser, now);
    const stored = db.refreshSession.create.mock.calls[0]?.[0].data;
    tx.refreshSession.findUnique.mockResolvedValue(
      row({ jti: stored?.jti, token_hash: stored?.token_hash, family_id: stored?.family_id }) as never
    );
    tx.refreshSession.updateMany.mockRejectedValue(new Error('db down'));

    await expect(revokeRefreshSession(issued.refreshToken, now)).rejects.toThrow('db down');
  });

  function expectFamilyLock(userId: string, familyId: string) {
    const sql = lockSql();
    expect(sql).toContain('pg_advisory_xact_lock');
    const key = String(lockKeys()[0]?.[0]);
    expect(key).toContain(userId);
    expect(key).toContain(familyId);
    expect(orderOf(tx.refreshSession.updateMany)).toBeGreaterThan(orderOf(tx.$queryRaw));
  }
});
