interface ImportMetaEnv {
  /** Public OAuth client ID; the same value is verified by the API. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.mp4?url' {
  const src: string;
  export default src;
}
