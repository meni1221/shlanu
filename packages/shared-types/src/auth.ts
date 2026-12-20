// Users, sessions and the profile a signed-in user sees.

import type { Locale } from './common';
import type { Family } from './family';
import type { NotificationPreferences } from './notifications';

export type UserRole = 'OWNER' | 'MEMBER';

export interface User {
  id: string;
  email: string;
  displayName: string;
  preferredLocale: Locale;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

/** `GET/PATCH /api/v1/settings/profile` — never includes password material. */
export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  preferredLocale: Locale;
  timezone: string;
  notificationPreferences: NotificationPreferences;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
  preferredLocale: Locale;
}

export interface AuthResponse {
  user: User;
  family?: Family;
}
