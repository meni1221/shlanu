/**
 * Security headers for every response the Worker serves.
 *
 * The API already sends its own (helmet-style) headers; those are kept
 * as-is. Static assets, agent pages and Markdown twins previously went
 * out with none, so the Worker now fills in whatever is missing —
 * without overwriting a stricter value set downstream.
 *
 * The CSP is deliberately a subset: the SPA loads Google Fonts, the
 * Google sign-in client and (on public pages only) GA4, so a full
 * default-src policy needs its own verified rollout. The directives
 * below cannot break those loads and still stop framing, base-tag
 * injection, plugins and off-site form posts.
 */

const SECURITY_HEADERS: Record<string, string> = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self), payment=()',
  'Content-Security-Policy':
    "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; " +
    "form-action 'self' https://accounts.google.com",
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
};

export const withSecurityHeaders = (response: Response): Response => {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};
