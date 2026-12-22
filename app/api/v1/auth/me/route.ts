import { NextRequest, NextResponse } from 'next/server';

import { requireAuth } from '@/lib/auth/middleware';
import { toPublicUser } from '@/lib/auth/profile';
import { successResponse } from '@/lib/api/response';

// GET /api/v1/auth/me — bootstrap endpoint. The client calls it on load to
// restore the user from the httpOnly cookies; it returns the profile only.
export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAuth(request);
  if ('error' in auth) {
    return auth.error;
  }

  return successResponse({ user: toPublicUser(auth.user) });
}
