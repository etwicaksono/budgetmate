// Public user profile shared by login / register / refresh / me responses.
// It never contains tokens; `has_ai_access` and `timezone` are included so the
// client can bootstrap from /auth/me after a reload.
export interface AuthProfile {
  id: string;
  email: string;
  username: string;
  full_name: string | null;
  timezone: string;
  has_ai_access: boolean;
}

export function toPublicUser(user: {
  id?: string;
  user_id: string;
  email: string;
  username: string;
  full_name: string | null;
  timezone: string;
  has_ai_access: boolean;
}): AuthProfile {
  return {
    id: user.id ?? user.user_id,
    email: user.email,
    username: user.username,
    full_name: user.full_name,
    timezone: user.timezone,
    has_ai_access: user.has_ai_access,
  };
}
