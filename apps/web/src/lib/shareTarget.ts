/**
 * Web Share Target: text shared from another app (WhatsApp, a browser, …)
 * into the installed PWA arrives as `title` / `text` / `url` query params
 * on `/share` (see `share_target` in the web app manifest). This turns that
 * loose trio into the two shapes the app can save: a task (title +
 * description) or a shopping item (one short name).
 *
 * Nothing here is trusted: the values come from whatever app shared them,
 * so they are only ever shown back to the signed-in user for editing and
 * saved through the regular authenticated API calls.
 */

export interface SharedContent {
  /** First line, fit for a task title. Empty when nothing was shared. */
  title: string;
  /** Everything else (extra lines and the link), fit for a task description. */
  description: string;
}

/** The shopping API rejects names longer than this. */
export const SHOPPING_NAME_MAX = 120;

const clean = (value: string | null): string => (value ?? '').replace(/\r\n?/g, '\n').trim();

/**
 * Normalizes the share params. Apps disagree on where things go: some put
 * the link in `url`, some append it to `text`, some send only `text`. The
 * title wins as the headline; otherwise the first line of the text is.
 * A link already inside the text is not repeated in the description.
 */
export const parseSharedContent = (params: URLSearchParams): SharedContent => {
  const sharedTitle = clean(params.get('title'));
  const text = clean(params.get('text'));
  const url = clean(params.get('url'));

  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const title = sharedTitle || lines[0] || url;
  const rest = sharedTitle ? lines : lines.slice(1);

  const descriptionParts = [...rest];
  if (url && url !== title && !text.includes(url)) descriptionParts.push(url);

  return { title, description: descriptionParts.join('\n') };
};

/** One-line name for the shopping list, within the API's length limit. */
export const shoppingNameFromShare = (content: SharedContent): string =>
  content.title.replace(/\s+/g, ' ').trim().slice(0, SHOPPING_NAME_MAX).trim();
