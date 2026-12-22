import type { User } from '@/features/auth/types/auth.types';
import { logError } from '@/lib/logger';

/**
 * State transitions the provider applies on behalf of the coordinator. The
 * coordinator owns no React state itself; the provider binds these to
 * `setUser`, `setIsAuthenticated`, `setLoading`.
 */
export interface AuthSessionPorts {
  getCurrentUser: () => Promise<User>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<User | null>;
  signedIn: (user: User) => void;
  signedOut: () => void;
  busy: (loading: boolean) => void;
}

export interface AuthSessionCoordinator {
  /** Bootstrap from GET /auth/me on mount. Resolves true only when the profile was applied. */
  restore: () => Promise<boolean>;
  /** The server already set the cookies on a login / register response. */
  login: (user: User) => void;
  /** Revokes the server-side session first; rejects (state untouched) when that fails. */
  logout: () => Promise<boolean>;
  refresh: () => Promise<boolean>;
  /** The session was rejected server-side (refresh failed) — reset once. */
  sessionLost: () => void;
  /** Provider unmounted: every in-flight result becomes stale. */
  dispose: () => void;
}

/**
 * Serializes the asynchronous auth transitions of the browser session with a
 * monotonic generation counter.
 *
 * Every transition that changes WHO is signed in (login, logout, session lost,
 * unmount) advances the generation. A restore or refresh captures the generation
 * when it starts and DISCARDS its result when the generation moved on, so a
 * late /auth/me or refresh response can never re-authenticate a user who has
 * already logged out, nor overwrite the profile of a newer login. Logout
 * advances the generation BEFORE awaiting the network call — a restore that is
 * still in flight when the user clicks "logout" is stale from that moment, not
 * from the moment the server answers.
 *
 * This module is deliberately free of React so the races are testable with
 * plain deferred promises (see __tests__/authSessionCoordinator.test.ts).
 */
export function createAuthSessionCoordinator(ports: AuthSessionPorts): AuthSessionCoordinator {
  let generation = 0;

  const advance = () => {
    generation += 1;
    return generation;
  };
  const isStale = (started: number) => started !== generation;

  async function restore(): Promise<boolean> {
    const started = advance();
    ports.busy(true);
    try {
      const profile = await ports.getCurrentUser();
      if (isStale(started)) return false;
      ports.signedIn(profile);
      ports.busy(false);
      return true;
    } catch (error) {
      if (isStale(started)) return false;
      // 401 after a failed refresh means "not signed in"; other failures
      // (network) are logged but leave the user unauthenticated as well.
      logError('Auth check error:', error);
      ports.signedOut();
      ports.busy(false);
      return false;
    }
  }

  function login(user: User): void {
    advance();
    ports.signedIn(user);
    ports.busy(false);
  }

  async function logout(): Promise<boolean> {
    // Invalidate BEFORE awaiting: nothing that started earlier may still apply.
    const started = advance();
    await ports.logout();
    // A newer transition (session lost, another login) owns the state now.
    if (isStale(started)) return false;
    ports.signedOut();
    ports.busy(false);
    return true;
  }

  async function refresh(): Promise<boolean> {
    const started = generation;
    let profile: User | null;
    try {
      profile = await ports.refreshToken();
    } catch (error) {
      logError('Token refresh error:', error);
      return false;
    }
    if (!profile || isStale(started)) return false;
    ports.signedIn(profile);
    return true;
  }

  function sessionLost(): void {
    advance();
    ports.signedOut();
    ports.busy(false);
  }

  function dispose(): void {
    advance();
  }

  return { restore, login, logout, refresh, sessionLost, dispose };
}
