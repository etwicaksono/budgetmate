/**
 * Real jose signing/verification with explicit fake secrets injected through
 * the environment. No local secret files are read.
 */
import {
  generateAccessToken,
  generateRefreshToken,
  issueTokenPair,
  verifyAccessToken,
  verifyRefreshToken,
} from '../jwt';

const SECRET_NAMES = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'] as const;
const originalEnv: Partial<Record<(typeof SECRET_NAMES)[number], string | undefined>> = {};

const user = { user_id: 'user-1', email: 'user@example.com', username: 'user' };
const DAY_MS = 24 * 60 * 60 * 1000;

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

describe('token issuance', () => {
  test('issues access and refresh tokens with unique jti claims and matching expiry', async () => {
    // The verifier checks expiry against the real clock, so issuance must not be
    // pinned to a fixed past date: its 24h token would read as expired later on.
    const now = new Date();
    const first = await issueTokenPair(user, { now });
    const second = await issueTokenPair(user, { now });

    const access = await verifyAccessToken(first.accessToken);
    const refresh = await verifyRefreshToken(first.refreshToken);

    expect(access).toMatchObject({ ...user, typ: 'access' });
    expect(typeof access.jti).toBe('string');
    expect(access.exp).toBe(Math.floor((now.getTime() + 24 * 60 * 60 * 1000) / 1000));
    expect(refresh).toMatchObject({ ...user, typ: 'refresh' });
    expect(refresh.jti).not.toBe(access.jti);
    expect(first.refreshJti).toBe(refresh.jti);
    expect(first.refreshExpiresAt).toEqual(new Date(now.getTime() + 7 * DAY_MS));
    expect(second.refreshJti).not.toBe(first.refreshJti);
  });
});

describe('token verification', () => {
  test('rejects a refresh token presented as an access token and vice versa', async () => {
    const pair = await issueTokenPair(user);

    await expect(verifyAccessToken(pair.refreshToken)).rejects.toMatchObject({ name: 'JsonWebTokenError' });
    await expect(verifyRefreshToken(pair.accessToken)).rejects.toMatchObject({ name: 'JsonWebTokenError' });
  });

  test('names the error TokenExpiredError for an expired access token', async () => {
    const now = new Date(Date.now() - 2 * DAY_MS);
    const token = await generateAccessToken(user, { now });

    await expect(verifyAccessToken(token)).rejects.toMatchObject({ name: 'TokenExpiredError' });
  });

  test('names the error JsonWebTokenError for a tampered or unsigned token', async () => {
    const [header, , signature] = (await generateAccessToken(user)).split('.');

    await expect(verifyAccessToken(`${header}.eyJ1c2VyX2lkIjoiZXZpbCJ9.${signature}`)).rejects.toMatchObject({
      name: 'JsonWebTokenError',
    });
    await expect(verifyAccessToken('not-a-token')).rejects.toMatchObject({ name: 'JsonWebTokenError' });
  });

  test('rejects a refresh token signed with the access secret', async () => {
    const forged = await generateAccessToken({ ...user, typ: 'refresh', jti: 'forged' });

    await expect(verifyRefreshToken(forged)).rejects.toMatchObject({ name: 'JsonWebTokenError' });
  });

  test.each(['HS384', 'HS512'] as const)(
    'rejects an access token signed with %s even when the secret is correct',
    async (alg) => {
      const { SignJWT } = await import('jose');
      const now = Math.floor(Date.now() / 1000);
      const token = await new SignJWT({ ...user, typ: 'access', jti: 'jti-hs', exp: now + 3600, iat: now })
        .setProtectedHeader({ alg })
        .sign(new TextEncoder().encode(process.env['JWT_ACCESS_SECRET']));

      await expect(verifyAccessToken(token)).rejects.toMatchObject({ name: 'JsonWebTokenError' });
    }
  );

  test('generateRefreshToken embeds the supplied jti', async () => {
    const token = await generateRefreshToken(user, { jti: 'fixed-jti', expiresAt: new Date(Date.now() + DAY_MS) });

    await expect(verifyRefreshToken(token)).resolves.toMatchObject({ jti: 'fixed-jti' });
  });

  test('fails fast with a clear error when a secret is missing', async () => {
    const saved = process.env['JWT_ACCESS_SECRET'];
    delete process.env['JWT_ACCESS_SECRET'];
    try {
      await expect(generateAccessToken(user)).rejects.toThrow('JWT_ACCESS_SECRET environment variable is required');
    } finally {
      process.env['JWT_ACCESS_SECRET'] = saved;
    }
  });
});
