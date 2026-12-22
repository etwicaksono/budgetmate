import { NextRequest, NextResponse } from 'next/server';
import { errorResponse } from '@/lib/api/response';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const API_PREFIX = '/api/';
const DEV_DEFAULT_ORIGIN = 'http://localhost:3000';
// same-origin/none are always fine; same-site still has to pass the exact
// Origin check; cross-site is rejected outright.
const ALLOWED_FETCH_SITES = new Set(['same-origin', 'same-site', 'none']);

export const CSRF_ERROR_CODE = 'CSRF_REJECTED';

// Strict parse of an Origin header value: it must be a bare http(s) origin with
// no path, query, credentials, or trailing slash (browsers send exactly that).
export function normalizeOrigin(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.origin === value ? url.origin : null;
  } catch {
    return null;
  }
}

function configOrigin(value: string): string | null {
  return normalizeOrigin(value.replace(/\/+$/, ''));
}

// Trusted origins come from NEXT_PUBLIC_APP_URL only (comma-separated allowed).
// localhost:3000 is a default for local development only; production without
// configuration trusts nothing (fail-closed). Host/forwarded headers are
// never used as a source of trust.
export function getTrustedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const configured = env['NEXT_PUBLIC_APP_URL']?.trim();
  const candidates = configured
    ? configured.split(',')
    : env['NODE_ENV'] === 'production'
      ? []
      : [DEV_DEFAULT_ORIGIN];
  const origins = new Set<string>();
  for (const candidate of candidates) {
    const origin = configOrigin(candidate.trim());
    if (origin) origins.add(origin);
  }
  return [...origins];
}

export function isMutatingApiRequest(request: NextRequest): boolean {
  return MUTATING_METHODS.has(request.method.toUpperCase()) && request.nextUrl.pathname.startsWith(API_PREFIX);
}

// Returns a 403 response when a mutating /api request fails the CSRF gate,
// or null when the request may proceed.
export function checkCsrf(request: NextRequest, env: NodeJS.ProcessEnv = process.env): NextResponse | null {
  if (!isMutatingApiRequest(request)) return null;

  const origin = normalizeOrigin(request.headers.get('origin'));
  // Missing, malformed, "null", or untrusted Origin -> reject.
  if (!origin || !getTrustedOrigins(env).includes(origin)) {
    return errorResponse(CSRF_ERROR_CODE, 'Request origin is not allowed', 403);
  }

  // Fetch Metadata: enforced whenever the browser sends it.
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && !ALLOWED_FETCH_SITES.has(fetchSite)) {
    return errorResponse(CSRF_ERROR_CODE, 'Cross-site requests are not allowed', 403);
  }
  if (request.headers.get('sec-fetch-mode') === 'navigate') {
    return errorResponse(CSRF_ERROR_CODE, 'Navigations to the API are not allowed', 403);
  }

  return null;
}
