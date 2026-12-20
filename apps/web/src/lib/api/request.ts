import { t } from '../i18n';
import { ApiError, extractCode, extractMessage, parsePayload } from './errors';

interface RequestOptions {
  body?: unknown;
  signal?: AbortSignal;
}

export const request = async <T>(
  method: string,
  path: string,
  options: RequestOptions = {},
): Promise<T> => {
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body,
      credentials: 'include',
      signal: options.signal,
    });
  } catch {
    throw new ApiError(t('לא ניתן להתחבר לשרת. בדקו את החיבור ונסו שוב.'), 0);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = parsePayload(await response.text());

  if (!response.ok) {
    throw new ApiError(
      extractMessage(payload, response.status),
      response.status,
      extractCode(payload),
    );
  }

  return payload as T;
};
