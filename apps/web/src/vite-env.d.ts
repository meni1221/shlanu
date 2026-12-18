interface ImportMetaEnv {
  /** Vite's built-in mode: 'development' | 'production' | custom. */
  readonly MODE: string;
  /** Public OAuth client ID; the same value is verified by the API. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  /** Sentry DSN for error monitoring; unset means reporting is off. */
  readonly VITE_SENTRY_DSN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.mp4?url' {
  const src: string;
  export default src;
}
