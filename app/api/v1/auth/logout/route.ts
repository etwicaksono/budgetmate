import { NextRequest, NextResponse } from 'next/server';

import { checkCsrf } from '@/lib/auth/csrf';
import { clearAuthCookies, readRefreshToken } from '@/lib/auth/cookies';
import { revokeRefreshSession } from '@/lib/auth/refreshSession';
import { successResponse, errorResponse } from '@/lib/api/response';
import { logError } from '@/lib/logger';

// Logout revokes the server-side refresh session identified by the refresh
// cookie. It deliberately does not require a valid access token, so a session
// can still be revoked after the access token (or the refresh token) expired.
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    // Shared CSRF gate (also enforced globally in proxy.ts).
    const csrf = checkCsrf(request);
    if (csrf) return csrf;

    const rawToken = readRefreshToken(request);
    // Unknown or already revoked sessions are idempotent: nothing left to revoke.
    if (rawToken) {
      await revokeRefreshSession(rawToken);
    }

    const response = successResponse(null, { message: 'Logged out successfully' });
    clearAuthCookies(response);
    return response;

  } catch (error) {
    // Never report a successful logout when the server could not revoke the
    // session; keep the cookies so the user can retry.
    logError('Logout error:', error);
    return errorResponse('LOGOUT_FAILED', 'Could not end the session. Please try again.', 500);
  }
}
