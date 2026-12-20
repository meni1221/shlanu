import { t } from '../i18n';

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

export const extractMessage = (payload: unknown, status: number): string => {
  if (typeof payload === 'string' && payload.trim()) {
    return payload;
  }

  if (payload && typeof payload === 'object') {
    const data = payload as {
      error?: { message?: string | string[] };
      message?: string | string[];
    };

    const raw = data.error?.message ?? data.message;
    if (Array.isArray(raw) && raw.length > 0) return String(raw[0]);
    if (typeof raw === 'string' && raw) return raw;
  }

  if (status === 401) return t('נדרשת התחברות');
  if (status === 403) return t('אין לך הרשאה לבצע פעולה זו');
  if (status === 404) return t('הפריט המבוקש לא נמצא');
  if (status >= 500) return t('אירעה שגיאה בשרת. נסו שוב מאוחר יותר.');
  return t('אירעה שגיאה. נסו שוב.');
};

export const extractCode = (payload: unknown): string | undefined => {
  if (payload && typeof payload === 'object') {
    const code = (payload as { error?: { code?: unknown } }).error?.code;
    if (typeof code === 'string') return code;
  }
  return undefined;
};

/** The server names the file it sends; fall back to a name that still makes sense. */
export const filenameFrom = (response: Response): string => {
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const match = disposition.match(/filename="([^"]+)"/);
  return match ? match[1] : 'shlanu-export.json';
};

/** Parses a response body as JSON when it is JSON, and as text when it is not. */
export const parsePayload = (text: string): unknown => {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};
