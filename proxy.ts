import { NextResponse, type NextRequest } from 'next/server';

import { checkCsrf, isMutatingApiRequest } from '@/lib/auth/csrf';

const originalScreenshot =
  /^\/images\/(dashboard|account|transaction|debt|budget|analytic)-screen\.png$/i;

export function proxy(request: NextRequest) {
  // CSRF gate for every mutating /api request (auth, backup, AI, data routes).
  // The exact-Origin + Fetch Metadata check lives in one shared helper that the
  // auth route handlers also call, so direct handler invocations are covered.
  if (isMutatingApiRequest(request)) {
    const rejected = checkCsrf(request);
    if (rejected) return rejected;
  }

  let pathname: string;
  try {
    pathname = decodeURIComponent(request.nextUrl.pathname);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const screen = originalScreenshot.exec(pathname)?.[1];

  if (!screen) return NextResponse.next();

  // Keep the supplied files intact for local editing without serving their private data.
  return NextResponse.rewrite(new URL(`/images/demo/${screen.toLowerCase()}.webp`, request.url));
}

export const config = {
  matcher: ['/:directory([iI][mM][aA][gG][eE][sS])/:path*', '/api/:path*'],
};
