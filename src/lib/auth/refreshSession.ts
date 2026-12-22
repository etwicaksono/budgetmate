import { createHash, randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';

import { prisma } from '@/lib/db/prisma';
import {
  REFRESH_TOKEN_TTL_MS,
  generateAccessToken,
  generateRefreshToken,
  issueTokenPair,
  verifyRefreshToken,
  type TokenPayload,
} from './jwt';

export interface SessionUser {
  id: string;
  email: string;
  username: string;
  full_name: string | null;
  timezone: string;
  has_ai_access: boolean;
}

export interface SessionAuthUser {
  user_id: string;
  email: string;
  username: string;
  full_name: string | null;
  timezone: string;
  has_ai_access: boolean;
}

type Tx = Prisma.TransactionClient;

// Root client or an interactive transaction: whatever persists a new session.
type SessionClient = Pick<Tx, 'refreshSession'>;

interface FamilyRef {
  user_id: string;
  family_id: string;
}

const USER_SELECT = { id: true, email: true, username: true, full_name: true, timezone: true, has_ai_access: true } as const;

export type RefreshRejectionCode = 'INVALID_TOKEN' | 'TOKEN_EXPIRED' | 'TOKEN_REUSED' | 'USER_NOT_FOUND';

export type RotateResult =
  | { status: 'rotated'; user: SessionAuthUser; accessToken: string; refreshToken: string }
  | { status: 'rejected'; code: RefreshRejectionCode };

const rejected = (code: RefreshRejectionCode): RotateResult => ({ status: 'rejected', code });

// Only the SHA-256 digest of the raw token is ever stored or compared.
export function hashRefreshToken(rawToken: string): string {
  return createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

function tokenPayload(userId: string, email: string, username: string): TokenPayload {
  return { user_id: userId, email, username };
}

const FAMILY_LOCK_NAMESPACE = 'budgetmate:refresh-session';

/**
 * Serializes EVERY mutation of one refresh-token family — rotation, replay /
 * expiry / deleted-user revocation and logout — through one PostgreSQL
 * transaction-scoped advisory lock, so no two transactions can interleave
 * their reads and writes on the same family. The key is an unambiguous JSON
 * tuple of namespace + user_id + family_id, hashed by hashtextextended(); it
 * is sent as a bound parameter and never interpolated into the SQL text. The
 * lock is released automatically on COMMIT / ROLLBACK. Each transaction takes
 * at most one family lock, so two family operations can never deadlock.
 *
 * The family is only known after the first lookup, so callers look the row up,
 * take the lock, and then RE-READ the row before applying any guard.
 */
async function lockFamily(tx: Tx, family: FamilyRef): Promise<void> {
  const key = JSON.stringify([FAMILY_LOCK_NAMESPACE, family.user_id, family.family_id]);
  // The lock function returns PostgreSQL void, which Prisma cannot deserialize.
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))::text`;
}

// Issue a new token pair and persist the refresh session (login / register).
// The raw refresh token is returned for the httpOnly cookie and never stored.
// Pass the surrounding transaction's client to persist the session atomically
// with the user row it belongs to (no nested transaction is opened).
export async function createRefreshSession(user: SessionUser, now: Date = new Date(), tx?: SessionClient) {
  const pair = await issueTokenPair(tokenPayload(user.id, user.email, user.username), { now });
  await (tx ?? prisma).refreshSession.create({
    data: {
      user_id: user.id,
      family_id: pair.refreshJti,
      jti: pair.refreshJti,
      token_hash: hashRefreshToken(pair.refreshToken),
      expires_at: pair.refreshExpiresAt,
    },
  });
  return { accessToken: pair.accessToken, refreshToken: pair.refreshToken };
}

// Revoke every active session of the same user + family. Deliberately scoped
// by user_id so a replay never touches another user's sessions.
async function revokeFamily(tx: Tx, session: FamilyRef, now: Date): Promise<number> {
  const result = await tx.refreshSession.updateMany({
    where: { user_id: session.user_id, family_id: session.family_id, revoked_at: null },
    data: { revoked_at: now },
  });
  return result.count;
}

/**
 * Atomic refresh rotation. Inside one transaction:
 *  1. load the session by token hash (legacy/stateless tokens have none),
 *  2. take the family's advisory lock and re-read the session under it,
 *  3. revoke + replace it with a guarded updateMany that must match exactly 1 row,
 *  4. insert the successor in the same family.
 * A replay or a race loser revokes the family; that revocation is returned as a
 * result so the transaction COMMITS (throwing would roll it back). A failing
 * successor insert lets the transaction reject, which rolls back the guarded
 * revocation too — the caller may then retry with the same token.
 */
export async function rotateRefreshSession(rawToken: string, now: Date = new Date()): Promise<RotateResult> {
  let payload;
  try {
    payload = await verifyRefreshToken(rawToken);
  } catch {
    return rejected('INVALID_TOKEN');
  }
  if (typeof payload.jti !== 'string' || payload.jti.length === 0) {
    // Stateless legacy refresh token: no persisted session to rotate.
    return rejected('INVALID_TOKEN');
  }
  const tokenHash = hashRefreshToken(rawToken);

  return prisma.$transaction(async (tx) => {
    // Initial lookup: the family is only known from the stored row.
    const found = await tx.refreshSession.findUnique({ where: { token_hash: tokenHash } });
    if (!found) return rejected('INVALID_TOKEN');

    await lockFamily(tx, found);

    // Re-read under the lock: the row may have been rotated or revoked while
    // this transaction waited; never decide on the pre-lock state.
    const session = await tx.refreshSession.findUnique({ where: { token_hash: tokenHash } });
    if (!session || session.user_id !== found.user_id || session.family_id !== found.family_id) {
      return rejected('INVALID_TOKEN');
    }

    // The signed token and the stored row disagree: treat it as reuse of a
    // stolen/edited token and revoke everything in that family.
    if (session.jti !== payload.jti || session.user_id !== payload.user_id) {
      await revokeFamily(tx, session, now);
      return rejected('TOKEN_REUSED');
    }

    if (session.revoked_at) {
      await revokeFamily(tx, session, now);
      return rejected('TOKEN_REUSED');
    }

    if (session.expires_at.getTime() <= now.getTime()) {
      await tx.refreshSession.updateMany({
        where: { id: session.id, user_id: session.user_id, revoked_at: null },
        data: { revoked_at: now },
      });
      return rejected('TOKEN_EXPIRED');
    }

    const user = await tx.user.findUnique({
      where: { id: session.user_id, deleted_at: null },
      select: USER_SELECT,
    });
    if (!user) {
      await revokeFamily(tx, session, now);
      return rejected('USER_NOT_FOUND');
    }

    const successorJti = randomUUID();
    const guarded = await tx.refreshSession.updateMany({
      where: {
        id: session.id,
        user_id: session.user_id,
        jti: session.jti,
        token_hash: tokenHash,
        revoked_at: null,
        expires_at: { gt: now },
      },
      data: { revoked_at: now, replaced_by_jti: successorJti },
    });
    if (guarded.count !== 1) {
      // Another request already rotated this token (race loser / replay).
      await revokeFamily(tx, session, now);
      return rejected('TOKEN_REUSED');
    }

    const refreshExpiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_MS);
    const refreshToken = await generateRefreshToken(
      tokenPayload(user.id, user.email, user.username),
      { jti: successorJti, expiresAt: refreshExpiresAt },
      { now }
    );
    await tx.refreshSession.create({
      data: {
        user_id: session.user_id,
        family_id: session.family_id,
        jti: successorJti,
        token_hash: hashRefreshToken(refreshToken),
        expires_at: refreshExpiresAt,
      },
    });

    const accessToken = await generateAccessToken(tokenPayload(user.id, user.email, user.username), { now });
    return {
      status: 'rotated',
      user: {
        user_id: user.id,
        email: user.email,
        username: user.username,
        full_name: user.full_name,
        timezone: user.timezone,
        has_ai_access: user.has_ai_access,
      },
      accessToken,
      refreshToken,
    };
  });
}

// Logout: revoke the family of the session matching the presented refresh
// cookie. The lookup is by hash only — including rows that were already
// rotated or revoked — because the cookie may still hold a token whose
// successor is active; revoking the whole family (same user_id + family_id)
// ends every session that grew out of the presented one. The JWT is
// deliberately NOT verified so a session can be revoked after its access
// token (or even the refresh token) has expired. Unknown sessions are
// idempotent ('not_found'); a failing revocation rejects so the transaction
// rolls back and the caller can report the failure.
export async function revokeRefreshSession(rawToken: string, now: Date = new Date()): Promise<'revoked' | 'not_found'> {
  const tokenHash = hashRefreshToken(rawToken);

  return prisma.$transaction(async (tx) => {
    const session = await tx.refreshSession.findUnique({ where: { token_hash: tokenHash } });
    if (!session) return 'not_found' as const;

    await lockFamily(tx, session);
    await revokeFamily(tx, session, now);
    return 'revoked' as const;
  });
}
