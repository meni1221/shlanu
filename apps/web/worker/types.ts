export interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  API_ORIGIN?: string;
  /** The same value as the API's `DIGEST_SECRET`, when one is set there. */
  DIGEST_SECRET?: string;
  /** Ed25519 private JWK (JSON) for Web Bot Auth signing; see webBotAuth.ts. */
  WEB_BOT_AUTH_PRIVATE_JWK?: string;
}

/** The arguments of a scheduled event, without pulling in the Workers types. */
export interface ScheduledEvent {
  scheduledTime: number;
  cron: string;
}

export interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}
