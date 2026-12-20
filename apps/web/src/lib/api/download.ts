import { t } from '../i18n';
import { ApiError, extractCode, extractMessage, filenameFrom, parsePayload } from './errors';

/**
 * A GET whose answer is a file. Kept here so credentials and the error
 * message stay the same as every other call — a bare `fetch` elsewhere would
 * be the one place where a 401 looks like an empty download.
 */
export const download = async (path: string): Promise<{ blob: Blob; filename: string }> => {
  let response: Response;
  try {
    response = await fetch(path, { credentials: 'include' });
  } catch {
    throw new ApiError(t('לא ניתן להתחבר לשרת. בדקו את החיבור ונסו שוב.'), 0);
  }

  if (!response.ok) {
    const payload = parsePayload(await response.text());
    throw new ApiError(
      extractMessage(payload, response.status),
      response.status,
      extractCode(payload),
    );
  }

  return { blob: await response.blob(), filename: filenameFrom(response) };
};
