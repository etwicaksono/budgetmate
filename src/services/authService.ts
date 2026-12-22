import axios from 'axios';
import type { User, AuthResponse } from '@/features/auth/types/auth.types';
import { APP_CONFIG } from '@/utils/constants';
import { api } from './api';
import { authFetch, refreshSession } from './authTransport';

export interface LoginRequest {
  email_or_username: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  username: string;
  password: string;
  full_name?: string;
}

export type RegisterResponse = AuthResponse;

// The refresh endpoint rotates the httpOnly cookies; its JSON body carries no tokens.
export interface RefreshResponse {
  success: boolean;
  data?: { user?: User } | null;
}

/**
 * Authentication service. Tokens never pass through JavaScript: the server sets
 * httpOnly cookies and every request is sent with `credentials: 'include'`.
 */
class AuthService {
  async login(credentials: LoginRequest): Promise<AuthResponse> {
    // Plain axios: the shared client's 401 -> refresh flow must not touch login.
    const response = await axios.post<AuthResponse>(`${APP_CONFIG.api.baseUrl}/auth/login`, credentials, {
      withCredentials: true,
    });
    return response.data;
  }

  async register(data: RegisterRequest): Promise<AuthResponse> {
    const response = await axios.post<AuthResponse>(`${APP_CONFIG.api.baseUrl}/auth/register`, data, {
      withCredentials: true,
    });
    return response.data;
  }

  /**
   * Revoke the server-side session and clear the cookies. Rejections propagate:
   * a logout must not be reported as successful when the server could not
   * revoke the session.
   */
  async logout(): Promise<void> {
    const response = await authFetch(`${APP_CONFIG.api.baseUrl}/auth/logout`, { method: 'POST' });
    if (!response.ok) {
      throw new Error(`Logout failed with status ${response.status}`);
    }
  }

  /** Returns the user when the shared refresh succeeded, null otherwise. */
  async refreshToken(): Promise<User | null> {
    const outcome = await refreshSession();
    if (outcome !== 'refreshed') return null;
    return this.getCurrentUser();
  }

  /** Bootstrap profile from the httpOnly cookies. */
  async getCurrentUser(): Promise<User> {
    const response = await authFetch(`${APP_CONFIG.api.baseUrl}/auth/me`);
    const body = (await response.json().catch(() => null)) as { data?: { user?: User } } | null;
    if (!response.ok || !body?.data?.user) {
      throw new Error(`Could not load the current user (status ${response.status})`);
    }
    return body.data.user;
  }

  async forgotPassword(email: string): Promise<unknown> {
    return api.post('/auth/forgot-password', { email });
  }

  async resetPassword(token: string, password: string): Promise<unknown> {
    return api.post('/auth/reset-password', { token, password });
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<unknown> {
    return api.post('/auth/change-password', {
      current_password: currentPassword,
      new_password: newPassword
    });
  }
}

export const authService = new AuthService();
