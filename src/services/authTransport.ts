/**
 * Shared cookie-based auth transport for the browser.
 *
 * Tokens live in httpOnly cookies, so JavaScript never reads, stores, or sends
 * a token. Every caller (Axios interceptors, AuthContext, AI streaming fetch,
 * backup upload/SSE) goes through this module so that:
 *  - requests are sent with `credentials: 'include'`;
 *  - a 401 triggers ONE shared refresh (single-flight mutex) before a single retry;
 *  - login / register / logout are never retried through the refresh flow;
 *  - consumed streaming bodies are never replayed.
 */
import { APP_CONFIG } from '@/utils/constants';
import { logError } from '@/lib/logger';

const REFRESH_ENDPOINT = '/auth/refresh';
// Legacy localStorage keys from the token-in-localStorage era. They are only
// ever removed (never read) so stale tokens disappear from existing browsers.
const LEGACY_STORAGE_KEYS = ['finance-app-auth-token', 'finance-app-refresh-token', 'finance-app-user-data'];
// Auth endpoints whose own 401 is the answer (bad credentials, reuse, ...).
const NO_REFRESH_ENDPOINT = /\/auth\/(login|register|logout)(\?|$)/;

export type RefreshOutcome = 'refreshed' | 'unauthenticated' | 'unavailable';
export type SessionLostReason = 'session_expired';
export type SessionLostHandler = (reason: SessionLostReason) => void;

let sessionLostHandler: SessionLostHandler | null = null;

// The app-level auth context registers itself so state and routing are reset
// in one place instead of each caller doing its own redirect.
export function setSessionLostHandler(handler: SessionLostHandler | null): void {
  sessionLostHandler = handler;
}

function notifySessionLost(): void {
  if (sessionLostHandler) {
    sessionLostHandler('session_expired');
    return;
  }
  if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
    window.location.href = `/login?session_expired=true`;
  }
}

function authUrl(path: string): string {
  return `${APP_CONFIG.api.baseUrl}${path}`;
}

let refreshInFlight: Promise<RefreshOutcome> | null = null;

async function performRefresh(): Promise<RefreshOutcome> {
  try {
    const response = await fetch(authUrl(REFRESH_ENDPOINT), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
    if (response.ok) return 'refreshed';
    // Only a definite rejection from the server means "no session".
    if (response.status === 401) {
      notifySessionLost();
      return 'unauthenticated';
    }
    return 'unavailable';
  } catch (error) {
    logError('Session refresh request failed:', error);
    return 'unavailable';
  }
}

// Single-flight refresh: concurrent callers await the same in-flight request.
export async function refreshSession(): Promise<RefreshOutcome> {
  if (!refreshInFlight) {
    refreshInFlight = performRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

export interface AuthFetchOptions {
  /** Set false to skip the 401 -> refresh -> retry flow (default: retry once). */
  retryOnUnauthorized?: boolean;
}

function isReplayable(body: RequestInit['body']): boolean {
  if (body == null) return true;
  return (
    typeof body === 'string' ||
    typeof body === 'number' ||
    typeof body === 'boolean' ||
    body instanceof Blob ||
    body instanceof FormData ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body)
  );
}

/**
 * `fetch` with cookies and a bounded 401 recovery. A 401 can mean "access
 * cookie missing/expired" (JS cannot inspect the httpOnly cookie), so one
 * refresh is attempted and the request replayed a single time.
 */
export async function authFetch(url: string, init: RequestInit = {}, options: AuthFetchOptions = {}): Promise<Response> {
  const send = (): Promise<Response> => fetch(url, { ...init, credentials: 'include' });
  const response = await send();
  const retryOnUnauthorized = options.retryOnUnauthorized !== false;
  if (response.status !== 401 || !retryOnUnauthorized || NO_REFRESH_ENDPOINT.test(url) || !isReplayable(init.body)) {
    return response;
  }

  const outcome = await refreshSession();
  if (outcome !== 'refreshed') return response;
  return send();
}

// Remove token artifacts left by the previous localStorage-based auth. Values
// are never read; the keys are simply deleted.
export function purgeLegacyTokenStorage(): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  for (const key of LEGACY_STORAGE_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Storage can be unavailable (privacy mode); nothing else to clean up.
    }
  }
}
