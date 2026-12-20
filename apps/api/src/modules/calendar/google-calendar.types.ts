/** Wire shapes for Google's OAuth and Calendar APIs, plus sync results. */

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface GoogleTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  id_token?: string;
  scope?: string;
}

export interface GoogleSignupTokens {
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
  idToken?: string;
  grantedScope: string;
}

export interface GoogleEventDateTime {
  date?: string;
  dateTime?: string;
  timeZone?: string;
}

export interface GoogleEvent {
  id: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  start?: GoogleEventDateTime;
  end?: GoogleEventDateTime;
  extendedProperties?: { private?: Record<string, string> };
}

export interface GoogleEventsPage {
  items?: GoogleEvent[];
  nextPageToken?: string;
  nextSyncToken?: string;
}

export interface GoogleCalendarSyncResult {
  pushed: number;
  pulled: number;
  updated: number;
  deleted: number;
  lastSyncedAt: string;
}

export interface GoogleCalendarPeriodicSyncResult {
  /** Connections that were due and synced cleanly. */
  synced: number;
  /** Connections that were due but failed; the next run retries them. */
  failed: number;
}

/** A Google event translated into the local calendar's columns. */
export interface MappedGoogleEvent {
  title: string;
  description: string | null;
  location: string | null;
  startsAt: Date;
  endsAt: Date;
  isAllDay: boolean;
  timezone: string;
}
