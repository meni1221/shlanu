import {
  GOOGLE_CALENDAR_API,
  GOOGLE_TOKEN_URL,
  GOOGLE_USERINFO_URL,
  REQUEST_RETRY_MS,
  REQUEST_TIMEOUT_MS,
} from './google-calendar.constants';
import type {
  GoogleEventsPage,
  GoogleOAuthConfig,
  GoogleTokenResponse,
} from './google-calendar.types';

/** A non-2xx answer from Google, carrying the status callers branch on. */
export class GoogleApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'GoogleApiError';
  }
}

/** A 410 on an incremental sync token; the caller restarts a full pull. */
export class SyncTokenExpiredError extends Error {
  constructor() {
    super('Google sync token expired');
    this.name = 'SyncTokenExpiredError';
  }
}

/**
 * The HTTP side of Google Calendar sync: token endpoint, userinfo and the
 * Calendar API, all behind one timeout and one transient-failure retry.
 * Holds no state, so the service can keep a single instance.
 */
export class GoogleCalendarClient {
  async exchangeCode(code: string, oauth: GoogleOAuthConfig): Promise<GoogleTokenResponse> {
    return this.requestTokens({
      grant_type: 'authorization_code',
      code,
      client_id: oauth.clientId,
      client_secret: oauth.clientSecret,
      redirect_uri: oauth.redirectUri,
    });
  }

  async requestTokens(params: Record<string, string>): Promise<GoogleTokenResponse> {
    const response = await this.fetchWithTimeout(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(params),
    });
    if (!response.ok) {
      throw new Error(`token endpoint answered ${response.status}`);
    }
    return (await response.json()) as GoogleTokenResponse;
  }

  async fetchAccountEmail(accessToken: string): Promise<string | null> {
    try {
      const response = await this.fetchWithTimeout(GOOGLE_USERINFO_URL, {
        headers: { authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) return null;
      const profile = (await response.json()) as { email?: string };
      return profile.email ?? null;
    } catch {
      return null;
    }
  }

  /** A 410 from Google means the sync token expired; the caller retries a full sync. */
  async listGoogleEvents(
    calendarId: string,
    params: URLSearchParams,
    token: string
  ): Promise<GoogleEventsPage> {
    try {
      return await this.googleRequest<GoogleEventsPage>(
        `${GOOGLE_CALENDAR_API}/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
        token
      );
    } catch (error) {
      if (error instanceof GoogleApiError && error.status === 410) {
        // The incremental token expired; the caller restarts with a full pull.
        throw new SyncTokenExpiredError();
      }
      throw error;
    }
  }

  async googleRequest<T = unknown>(
    url: string,
    accessToken: string,
    init: { method?: string; body?: string } = {}
  ): Promise<T> {
    const send = () =>
      this.fetchWithTimeout(url, {
        method: init.method ?? 'GET',
        headers: {
          authorization: `Bearer ${accessToken}`,
          ...(init.body ? { 'content-type': 'application/json' } : {}),
        },
        body: init.body,
      });

    let response = await send();

    // One retry after a transient failure; a 401 is not retried here because
    // the caller refreshes the token before making the request.
    if (response.status >= 500) {
      await new Promise((resolve) => setTimeout(resolve, REQUEST_RETRY_MS));
      response = await send();
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new GoogleApiError(response.status, text.slice(0, 300) || `Google API ${response.status}`);
    }
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  private async fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }
}
