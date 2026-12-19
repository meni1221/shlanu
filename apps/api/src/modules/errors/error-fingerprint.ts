/**
 * What an error count is allowed to remember.
 *
 * A fingerprint is only an error class name plus where it happened in the
 * fixed vocabulary of the app — an allowlisted page name from the browser,
 * or a normalized route from the server. Never a message, a stack, a user,
 * a family, an IP address or a raw URL: messages and URLs can carry names,
 * tokens and ids, and a count must not be traceable to a person. The stack
 * itself stays in the deployment log, where the request id can find it.
 */

/** Longest error class name we keep; anything longer is not a class name. */
const MAX_NAME_LENGTH = 64;

/** Keeps only characters a JavaScript error class name can contain. */
export const sanitizeErrorName = (name: unknown): string => {
  if (typeof name !== 'string') return 'Error';
  const cleaned = name.replace(/[^A-Za-z0-9_$]/g, '').slice(0, MAX_NAME_LENGTH);
  return cleaned || 'Error';
};

/**
 * Turns a request path into its route shape: query dropped, and every
 * segment that looks like an id (a cuid, a uuid, a long token, a number)
 * replaced with `:id`, so `/api/v1/tasks/clx123…` counts as one route and
 * the id itself is never stored.
 */
export const normalizeRoutePath = (rawPath: string): string => {
  const path = rawPath.split('?')[0].split('#')[0];
  const segments = path
    .split('/')
    .filter(Boolean)
    .map((segment) =>
      /^[0-9]+$/.test(segment) ||
      /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(segment) ||
      segment.length >= 20
        ? ':id'
        : segment.replace(/[^A-Za-z0-9._-]/g, '')
    )
    .filter(Boolean);
  return `/${segments.join('/')}`.slice(0, 120);
};

/** Fingerprint for a server failure: `TypeError:POST /api/v1/tasks`. */
export const serverErrorFingerprint = (
  exception: unknown,
  method: string,
  rawPath: string
): string => {
  const name = sanitizeErrorName(
    exception instanceof Error ? exception.name : undefined
  );
  const verb = /^[A-Z]{3,7}$/.test(method) ? method : 'GET';
  return `${name}:${verb} ${normalizeRoutePath(rawPath)}`;
};

/** Fingerprint for a browser render failure: `TypeError:page_tasks`. */
export const webErrorFingerprint = (name: unknown, page: string): string =>
  `${sanitizeErrorName(name)}:${page}`;
