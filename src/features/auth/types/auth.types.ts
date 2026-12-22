/**
 * Auth domain type definitions.
 * Extracted from AuthContext.tsx and authService.ts.
 */

export interface User {
  id: string;
  email: string;
  username: string;
  full_name?: string | null;
  timezone: string;
  has_ai_access?: boolean;
}

// Tokens are never exposed to JavaScript: they live in httpOnly cookies
// (`budgetmate_access`, `budgetmate_refresh`). A successful login or
// registration only returns the user profile.
export interface LoginResponse {
  user: User;
}

export interface AuthResponse {
  success: boolean;
  data: {
    user: User;
  };
  message?: string;
}
