import { NextRequest, NextResponse } from 'next/server';

import { checkCsrf } from '@/lib/auth/csrf';
import { clearAuthCookies, readRefreshToken, setAuthCookies } from '@/lib/auth/cookies';
import { toPublicUser } from '@/lib/auth/profile';
import { rotateRefreshSession } from '@/lib/auth/refreshSession';
import { successResponse, errorResponse } from '@/lib/api/response';
import { logError } from '@/lib/logger';

// The refresh token travels only in the httpOnly `budgetmate_refresh` cookie
// (path /api/v1/auth). There is no JSON body contract for it anymore.
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    // Shared CSRF gate (also enforced globally in proxy.ts).
    const csrf = checkCsrf(request);
    if (csrf) return csrf;

    const rawToken = readRefreshToken(request);
    if (!rawToken) {
      const response = errorResponse('INVALID_TOKEN', 'Invalid or expired refresh token', 401);
      clearAuthCookies(response);
      return response;
    }

    // Rotation is atomic inside the service: the presented session is revoked
    // and replaced by a successor, or (on replay / race loss) the whole family
    // of the same user is revoked and that revocation is committed.
    const result = await rotateRefreshSession(rawToken);

    if (result.status === 'rejected') {
      const response = errorResponse(result.code, 'Invalid or expired refresh token', 401);
      // Drop the dead cookies so the browser stops sending them.
      clearAuthCookies(response);
      return response;
    }

    const response = successResponse({ user: toPublicUser(result.user) }, { message: 'Token refreshed successfully' });
    setAuthCookies(response, { accessToken: result.accessToken, refreshToken: result.refreshToken });
    return response;

  } catch (error) {
    // A failure inside the rotation transaction rolled back, so the previously
    // issued cookie is still valid and the client may retry. Do not clear it.
    logError('Token refresh error:', error);
    return errorResponse(
      'INTERNAL_ERROR',
      'An error occurred during token refresh',
      500
    );
  }
}
