import { z } from 'zod';
import { registry } from '../registry';
import { LoginSchema, RegisterSchema } from '@/lib/validation/auth';

export const UserSchema = registry.register(
  'User',
  z.object({
    id: z.string().openapi({ example: 'clq1234560000000000000000' }),
    username: z.string().openapi({ example: 'johndoe' }),
    email: z.string().openapi({ example: 'john@example.com' }),
    full_name: z.string().nullable().openapi({ example: 'John Doe' }),
    timezone: z.string().openapi({ example: 'America/New_York' }),
    locale: z.string().openapi({ example: 'en-US' }),
    has_ai_access: z.boolean().openapi({ example: false }),
    created_at: z.date().openapi({ example: '2023-12-01T00:00:00Z' })
  })
);

// Auth profile returned by login / register / refresh / me. It never carries
// tokens: the access and refresh tokens travel exclusively in httpOnly cookies
// (`budgetmate_access`, path `/`) and (`budgetmate_refresh`, path `/api/v1/auth`).
export const AuthProfileSchema = registry.register(
  'AuthProfile',
  z.object({
    id: z.string().openapi({ example: 'clq1234560000000000000000' }),
    username: z.string().openapi({ example: 'johndoe' }),
    email: z.string().openapi({ example: 'john@example.com' }),
    full_name: z.string().nullable().openapi({ example: 'John Doe' }),
    timezone: z.string().openapi({ example: 'America/New_York' }),
    has_ai_access: z.boolean().openapi({ example: false })
  })
);

const AuthResponse = z.object({
  success: z.boolean(),
  data: z.object({ user: AuthProfileSchema })
});

const LoginRequest = registry.register('LoginRequest', LoginSchema);
const RegisterRequest = registry.register('RegisterRequest', RegisterSchema);

// Every mutating /api request (including all auth routes) must pass the CSRF
// gate: an exact trusted `Origin` header (NEXT_PUBLIC_APP_URL) and, when sent
// by the browser, non-cross-site Fetch Metadata. Missing or untrusted origins
// are rejected with 403 `CSRF_REJECTED`.

// POST /api/v1/auth/login
registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/login',
  security: [],
  description: 'Authenticate user; sets httpOnly access and refresh cookies and returns the user profile (no tokens in the body)',
  summary: 'Login',
  tags: ['Auth'],
  request: {
    body: {
      content: { 'application/json': { schema: LoginRequest } }
    }
  },
  responses: {
    200: {
      description: 'Login successful',
      content: { 'application/json': { schema: AuthResponse } }
    },
    403: { description: 'CSRF_REJECTED — missing or untrusted request origin' }
  }
});

// POST /api/v1/auth/register
registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/register',
  security: [],
  description: 'Register a new user; sets httpOnly access and refresh cookies and returns the user profile (no tokens in the body)',
  summary: 'Register',
  tags: ['Auth'],
  request: {
    body: {
      content: { 'application/json': { schema: RegisterRequest } }
    }
  },
  responses: {
    201: {
      description: 'Registration successful',
      content: { 'application/json': { schema: AuthResponse } }
    },
    403: { description: 'CSRF_REJECTED — missing or untrusted request origin' }
  }
});

// GET /api/v1/auth/me
registry.registerPath({
  method: 'get',
  path: '/api/v1/auth/me',
  description: 'Return the authenticated user from the httpOnly access cookie (bootstrap after reload)',
  summary: 'Current user',
  tags: ['Auth'],
  responses: {
    200: {
      description: 'Authenticated user',
      content: { 'application/json': { schema: AuthResponse } }
    },
    401: { description: 'Not authenticated' }
  }
});

// POST /api/v1/auth/logout
registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/logout',
  security: [],
  description: 'Revoke the server-side refresh session and clear the auth cookies. Works even when the access token has expired',
  summary: 'Logout',
  tags: ['Auth'],
  responses: {
    200: {
      description: 'Logout successful',
      content: {
        'application/json': {
          schema: z.object({ success: z.boolean() })
        }
      }
    },
    403: { description: 'CSRF_REJECTED — missing or untrusted request origin' },
    500: { description: 'LOGOUT_FAILED — the session could not be revoked' }
  }
});

// POST /api/v1/auth/refresh
registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/refresh',
  security: [{ refreshCookieAuth: [] }],
  description: 'Rotate the refresh session using the httpOnly refresh cookie; sets new access and refresh cookies. No request body',
  summary: 'Refresh session',
  tags: ['Auth'],
  responses: {
    200: {
      description: 'Session rotated',
      content: { 'application/json': { schema: AuthResponse } }
    },
    401: { description: 'INVALID_TOKEN / TOKEN_EXPIRED / TOKEN_REUSED / USER_NOT_FOUND — cookies cleared' },
    403: { description: 'CSRF_REJECTED — missing or untrusted request origin' }
  }
});
