import { NextRequest, NextResponse } from 'next/server';
import { verifyAccessToken } from './jwt';
import { readAccessToken } from './cookies';
import { errorResponse } from '@/lib/api/response';
import { prisma } from '@/lib/db/prisma';
import { logError } from '@/lib/logger';

// Auth result types
export interface AuthUser {
  user_id: string;
  email: string;
  username: string;
  full_name: string | null;
  timezone: string;
  has_ai_access: boolean;
}

export interface AuthResult {
  user: AuthUser;
}

export interface AuthError {
  error: NextResponse;
}

const USER_SELECT = {
  id: true,
  email: true,
  username: true,
  email_verified: true,
  full_name: true,
  timezone: true,
  has_ai_access: true,
} as const;

function toAuthUser(user: {
  id: string;
  email: string;
  username: string;
  full_name: string | null;
  timezone: string;
  has_ai_access: boolean;
}): AuthUser {
  return {
    user_id: user.id,
    email: user.email,
    username: user.username,
    full_name: user.full_name,
    timezone: user.timezone,
    has_ai_access: user.has_ai_access,
  };
}

// Main auth middleware function.
// Transport is cookie-only: the browser sends the httpOnly `budgetmate_access`
// cookie automatically. Bearer headers and refresh tokens in bodies are not
// accepted. Cross-site request forgery is blocked globally in proxy.ts.
export async function requireAuth(request: NextRequest): Promise<AuthResult | AuthError> {
  try {
    const token = readAccessToken(request);

    if (!token) {
      return {
        error: errorResponse('AUTH_REQUIRED', 'Authentication required', 401)
      };
    }

    // Verify token
    const payload = await verifyAccessToken(token);

    // Verify user still exists and is active
    const user = await prisma.user.findUnique({
      where: {
        id: payload.user_id,
        deleted_at: null // User not deleted
      },
      select: USER_SELECT
    });

    if (!user) {
      return {
        error: errorResponse('USER_NOT_FOUND', 'User not found or has been deactivated', 401)
      };
    }

    // Return authenticated user
    return { user: toAuthUser(user) };
  } catch (error: unknown) {
    // Handle specific JWT errors
    if (error instanceof Error) {
      // Token expired - return specific error code for frontend to refresh
      // This is expected behavior, no need to log as error
      if (error.name === 'TokenExpiredError' || error.message?.includes('expired')) {
        return {
          error: errorResponse('TOKEN_EXPIRED', 'Access token has expired', 401)
        };
      }

      // Invalid token (wrong signature, malformed, etc.)
      if (error.name === 'JsonWebTokenError' || error.message?.includes('Invalid')) {
        return {
          error: errorResponse('TOKEN_INVALID', 'Invalid authentication token', 401)
        };
      }
    }

    // Log unexpected auth errors
    logError('Unexpected auth error:', error);

    // Generic auth error
    return {
      error: errorResponse('AUTH_FAILED', 'Authentication failed', 401)
    };
  }
}

// Optional auth (doesn't fail if no token)
export async function optionalAuth(request: NextRequest): Promise<AuthUser | null> {
  try {
    const token = readAccessToken(request);
    if (!token) {
      return null;
    }

    const payload = await verifyAccessToken(token);

    const user = await prisma.user.findUnique({
      where: {
        id: payload.user_id,
        deleted_at: null
      },
      select: USER_SELECT
    });

    if (!user) {
      return null;
    }

    return toAuthUser(user);
  } catch {
    return null;
  }
}

// Auth guard for the AI routes: requires authentication AND has_ai_access.
// The flag is read from the database on every request so that revoking access
// takes effect immediately, without waiting for the token to expire.
export async function requireAIAuth(request: NextRequest): Promise<AuthResult | AuthError> {
  const auth = await requireAuth(request);
  if ('error' in auth) {
    return auth;
  }

  if (!auth.user.has_ai_access) {
    return {
      error: errorResponse('AI_ACCESS_DENIED', 'AI access is not enabled for this account', 403)
    };
  }

  return auth;
}

// Rate limiting helper
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

export function checkRateLimit(
  identifier: string,
  maxRequests: number = 10,
  windowMs: number = 60000
): boolean {
  const now = Date.now();
  const userLimit = rateLimitMap.get(identifier);

  if (!userLimit || now > userLimit.resetTime) {
    rateLimitMap.set(identifier, {
      count: 1,
      resetTime: now + windowMs
    });
    return true;
  }

  if (userLimit.count >= maxRequests) {
    return false;
  }

  userLimit.count++;
  return true;
}
