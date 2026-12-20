/**
 * Thin, typed wrapper around `fetch` for the Shlanu API.
 *
 * Every call goes through here so that credentials, error handling and
 * payload shapes stay consistent across pages. The API is same-origin (Vite
 * proxies `/api` in development), so relative paths are always used.
 *
 * Split by concern: `errors` (ApiError and payload reading), `request` (the
 * JSON verbs) and `download` (file answers). This barrel keeps the public
 * surface that `lib/api` always had.
 */

import { download } from './download';
import { request } from './request';

export { ApiError } from './errors';

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>('GET', path, { signal }),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, { body }),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { body }),
  del: <T>(path: string, body?: unknown) => request<T>('DELETE', path, { body }),
  download,
};
