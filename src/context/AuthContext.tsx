'use client';

import React, { createContext, useContext, useEffect, useCallback, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { authService } from '@/services/authService';
import type { User } from '@/features/auth/types/auth.types';
import { purgeLegacyTokenStorage, setSessionLostHandler } from '@/services/authTransport';
import { createAuthSessionCoordinator } from './authSessionCoordinator';
import { useToast } from './ToastContext';
import { useAuthState } from './AuthStateContext';

interface LoginPayload {
  user: User;
}

interface AuthContextValue {
  isAuthenticated: boolean;
  loading: boolean;
  user: User | null;
  login: (response: LoginPayload) => Promise<void>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/**
 * Session state for the cookie-based auth. JavaScript never sees a token: the
 * profile is restored from GET /auth/me (which coordinates a refresh through
 * the shared client mutex when the access cookie has expired).
 *
 * The asynchronous transitions live in `createAuthSessionCoordinator`, which
 * guards them with a generation counter so a delayed restore or refresh can
 * never re-authenticate the user after a logout or overwrite a newer login.
 */
export function AuthProvider({ children }: { children: ReactNode }): React.ReactElement {
  const router = useRouter();
  const { showToast } = useToast();
  const { isAuthenticated, setIsAuthenticated, loading, setLoading } = useAuthState();
  const [user, setUser] = React.useState<User | null>(null);

  const clearAuthState = useCallback(() => {
    setIsAuthenticated(false);
    setUser(null);
  }, [setIsAuthenticated]);

  const [coordinator] = React.useState(() =>
    createAuthSessionCoordinator({
      getCurrentUser: () => authService.getCurrentUser(),
      logout: () => authService.logout(),
      refreshToken: () => authService.refreshToken(),
      signedIn: (profile) => {
        setUser(profile);
        setIsAuthenticated(true);
      },
      signedOut: clearAuthState,
      busy: setLoading,
    })
  );

  // Any caller that learns the session is gone (refresh rejected server-side)
  // lands here: reset state and send the user to login once.
  useEffect(() => {
    setSessionLostHandler(() => {
      coordinator.sessionLost();
      if (!window.location.pathname.includes('/login')) {
        router.push('/login?session_expired=true');
      }
    });
    return () => setSessionLostHandler(null);
  }, [coordinator, router]);

  // Restore the session on mount from the httpOnly cookies. Unmounting makes
  // every in-flight result stale.
  useEffect(() => {
    purgeLegacyTokenStorage();
    void coordinator.restore();
    return () => coordinator.dispose();
  }, [coordinator]);

  const login = async (response: LoginPayload) => {
    // The server already set the httpOnly cookies; only the profile is kept.
    // login() also discards any mount-time restore still in flight.
    coordinator.login(response.user);

    showToast('Login successful!', 'success');
    router.push('/');
  };

  const logout = async () => {
    // The server must revoke the refresh session before we report success.
    // A failure propagates and keeps the current auth state so the user can
    // retry — no success toast, no redirect, and a restore that was still in
    // flight is discarded instead of resurrecting the old session.
    const ended = await coordinator.logout();
    if (!ended) return;

    showToast('Logged out successfully', 'success');
    router.push('/login');
  };

  const refreshToken = (): Promise<boolean> => coordinator.refresh();

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        loading,
        user,
        login,
        logout,
        refreshToken
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
