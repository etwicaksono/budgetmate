import { SignJWT, jwtVerify, type JWTPayload } from 'jose';
import { randomUUID } from 'node:crypto';

// Secrets are resolved lazily on first use and fail fast — no insecure fallbacks.
// Reading them lazily also lets tests inject explicit fake secrets through env.
const ACCESS_SECRET_ENV = 'JWT_ACCESS_SECRET';
const REFRESH_SECRET_ENV = 'JWT_REFRESH_SECRET';

function encodeSecret(name: string): Uint8Array {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} environment variable is required`);
  }
  return new TextEncoder().encode(value);
}

// Token expiry times (preserved from the previous contract: access 24h, refresh 7d)
export const ACCESS_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type TokenType = 'access' | 'refresh';

// Token payload interface extending JWTPayload
export interface TokenPayload extends JWTPayload {
  user_id: string;
  email: string;
  username: string;
}

export interface IssuedTokenPayload extends TokenPayload {
  typ: TokenType;
  jti: string;
}

export interface IssueOptions {
  /** Clock injection for deterministic tests; defaults to the current time. */
  now?: Date;
}

async function sign(
  payload: TokenPayload,
  secretEnv: string,
  typ: TokenType,
  expiresAt: Date,
  jti: string,
  now: Date
): Promise<string> {
  return new SignJWT({ ...payload, typ, jti })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(now)
    .setExpirationTime(expiresAt)
    .sign(encodeSecret(secretEnv));
}

function isExpired(error: unknown): boolean {
  return error instanceof Error && error.message.includes('"exp" claim');
}

// Generate access token
export async function generateAccessToken(payload: TokenPayload, options: IssueOptions = {}): Promise<string> {
  const now = options.now ?? new Date();
  return sign(payload, ACCESS_SECRET_ENV, 'access', new Date(now.getTime() + ACCESS_TOKEN_TTL_MS), randomUUID(), now);
}

// Generate refresh token bound to a server-side RefreshSession (jti)
export async function generateRefreshToken(
  payload: TokenPayload,
  session: { jti: string; expiresAt: Date },
  options: IssueOptions = {}
): Promise<string> {
  const now = options.now ?? new Date();
  return sign(payload, REFRESH_SECRET_ENV, 'refresh', session.expiresAt, session.jti, now);
}

export interface IssuedTokenPair {
  accessToken: string;
  refreshToken: string;
  refreshJti: string;
  refreshExpiresAt: Date;
}

// Issue an access token plus a refresh token whose jti/expiry the caller persists.
export async function issueTokenPair(payload: TokenPayload, options: IssueOptions = {}): Promise<IssuedTokenPair> {
  const now = options.now ?? new Date();
  const refreshExpiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_MS);
  const refreshJti = randomUUID();

  const [accessToken, refreshToken] = await Promise.all([
    generateAccessToken(payload, { now }),
    generateRefreshToken(payload, { jti: refreshJti, expiresAt: refreshExpiresAt }, { now }),
  ]);

  return { accessToken, refreshToken, refreshJti, refreshExpiresAt };
}

function invalidToken(message: string): Error {
  const error = new Error(message);
  error.name = 'JsonWebTokenError';
  return error;
}

async function verify(token: string, secretEnv: string, typ: TokenType, label: string): Promise<IssuedTokenPayload> {
  let payload: JWTPayload;
  try {
    // Pin the algorithm: the secret is symmetric, so without an allow-list jose
    // would also accept HS384/HS512 (and the verifier must never derive the
    // algorithm from the untrusted token header).
    ({ payload } = await jwtVerify(token, encodeSecret(secretEnv), { algorithms: ['HS256'] }));
  } catch (error) {
    if (isExpired(error)) {
      const expiredError = new Error(`${label} has expired`);
      expiredError.name = 'TokenExpiredError';
      throw expiredError;
    }
    throw invalidToken(`Invalid ${label.toLowerCase()}`);
  }
  // Reject type confusion: a refresh token must never be accepted as an access
  // token (or the other way round), even if the signature verifies.
  if (payload['typ'] !== typ || typeof payload['jti'] !== 'string' || payload['jti'].length === 0) {
    throw invalidToken(`Invalid ${label.toLowerCase()}`);
  }
  return payload as unknown as IssuedTokenPayload;
}

// Verify access token
export async function verifyAccessToken(token: string): Promise<IssuedTokenPayload> {
  return verify(token, ACCESS_SECRET_ENV, 'access', 'Access token');
}

// Verify refresh token
export async function verifyRefreshToken(token: string): Promise<IssuedTokenPayload> {
  return verify(token, REFRESH_SECRET_ENV, 'refresh', 'Refresh token');
}
