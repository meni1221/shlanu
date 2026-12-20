import type { GoogleOAuthConfig } from './google-calendar.types';

/** The OAuth client from the environment, or null when Google is not set up. */
export const googleOAuthConfig = (): GoogleOAuthConfig | null => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  const apiUrl = (process.env.API_URL ?? 'http://localhost:3001').replace(/\/+$/, '');
  const redirectUri =
    process.env.GOOGLE_CALENDAR_REDIRECT_URI ?? `${apiUrl}/api/v1/calendar/google/callback`;

  return { clientId, clientSecret, redirectUri };
};

export const frontendUrl = (): string =>
  (process.env.FRONTEND_URL ?? 'http://localhost:5173').replace(/\/+$/, '');
