import { NextResponse, type NextRequest } from 'next/server';

const originalScreenshot =
  /^\/images\/(dashboard|account|transaction|debt|budget|analytic)-screen\.png$/i;

export function proxy(request: NextRequest) {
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
  matcher: '/:directory([iI][mM][aA][gG][eE][sS])/:path*',
};
