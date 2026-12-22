import { NextRequest, NextResponse } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { verifyPassword } from '@/lib/auth/password';
import { checkCsrf } from '@/lib/auth/csrf';
import { setAuthCookies } from '@/lib/auth/cookies';
import type { AuthProfile } from '@/lib/auth/profile';
import { createRefreshSession } from '@/lib/auth/refreshSession';
import { checkRateLimit } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/api/response';
import { LoginSchema } from '@/lib/validation/auth';
import { logError } from '@/lib/logger';

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    // Defense in depth: the global proxy gate covers every /api mutation; the
    // shared check here also protects direct handler invocations.
    const csrf = checkCsrf(request);
    if (csrf) return csrf;

    const body = await request.json();
    const validation = LoginSchema.safeParse(body);

    if (!validation.success) {
      return errorResponse(
        'VALIDATION_ERROR',
        'Validation failed',
        400,
        validation.error.errors
      );
    }

    const { email_or_username, password } = validation.data;

    // Rate limiting
    const identifier = email_or_username.toLowerCase();
    if (!checkRateLimit(`login:${identifier}`, 5, 60000)) { // 5 attempts per minute
      return errorResponse(
        'RATE_LIMIT',
        'Too many login attempts. Please try again later.',
        429
      );
    }

    // Find user by email or username
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { username: identifier }
        ],
        deleted_at: null // User not deleted
      }
    });

    if (!user) {
      return errorResponse(
        'INVALID_CREDENTIALS',
        'Invalid email/username or password',
        401
      );
    }

    // Verify password
    const isValidPassword = await verifyPassword(password, user.password_hash);

    if (!isValidPassword) {
      return errorResponse(
        'INVALID_CREDENTIALS',
        'Invalid email/username or password',
        401
      );
    }

    const profile: AuthProfile = {
      id: user.id,
      email: user.email,
      username: user.username,
      full_name: user.full_name,
      timezone: user.timezone,
      has_ai_access: user.has_ai_access,
    };

    // Issue tokens and persist the refresh session in the SAME transaction as
    // the last-login update: either both are committed or neither, so a failed
    // commit can never leave an orphan session. Login only succeeds when the
    // transaction committed; the tokens travel exclusively in httpOnly cookies.
    const tokens = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { updated_at: new Date() }
      });
      return createRefreshSession(profile, new Date(), tx);
    });

    const response = successResponse({ user: profile }, { message: 'Login successful' });
    setAuthCookies(response, { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken });
    return response;

  } catch (error) {
    logError('Login error:', error);
    return errorResponse(
      'INTERNAL_ERROR',
      'An error occurred during login',
      500
    );
  }
}
