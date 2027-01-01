/**
 * Agent-facing surface of the public site.
 *
 * Three honest pieces, all over public content only — no account data, no
 * credentials, no invented OAuth/MCP metadata:
 *
 * - `/auth.md` served as Markdown (the file lives in `public/auth.md`).
 * - `/ask`, a minimal NLWeb-style question endpoint answering from the
 *   public product facts below (the same facts as `public/llms.txt`).
 * - Real 404s for unknown paths, with a Markdown body when the caller asks
 *   for one, instead of the SPA shell with a 200 (soft-404).
 */

import { matchQuality, parseAccept, preferredRepresentation } from './negotiation';

const PUBLIC_PAGES: Array<{ path: string; title: string; keywords: string[]; summary: string }> = [
  {
    path: '/family-organizer',
    title: 'אפליקציה לניהול משפחה',
    keywords: ['ניהול משפחה', 'משפחה חכמה', 'family organizer', 'family management'],
    summary:
      'שלנו מרכזת את ניהול חיי המשפחה במקום אחד: משימות, יומן, תינוק, תקציב וקניות, בעברית ובאנגלית ובחינם.',
  },
  {
    path: '/family-tasks',
    title: 'משימות משותפות למשפחה',
    keywords: ['משימות', 'מטלות', 'tasks', 'חלוקת מטלות'],
    summary: 'חלוקת משימות הבית בין בני המשפחה, עם תאריכי יעד, תזכורות והתראות למי שהמשימה שויכה אליו.',
  },
  {
    path: '/family-calendar',
    title: 'יומן משפחתי משותף',
    keywords: ['יומן', 'לוח שנה', 'calendar', 'google calendar', 'תורים'],
    summary:
      'יומן משפחתי משותף עם תזכורות וסנכרון דו-כיווני עם Google Calendar שמתעדכן כל רבע שעה.',
  },
  {
    path: '/family-budget',
    title: 'תקציב משפחתי',
    keywords: ['תקציב', 'הוצאות', 'budget', 'expenses'],
    summary:
      'מעקב הוצאות הבית לפי קטגוריות ובני משפחה, עם סיכום חודשי. נתוני ההוצאות אינם נשלחים לעיבוד AI חיצוני.',
  },
  {
    path: '/baby-tracking',
    title: 'מעקב תינוק',
    keywords: ['תינוק', 'האכלה', 'שינה', 'חיתולים', 'baby'],
    summary: 'מעקב האכלות, שינה וחיתולים ששני ההורים רואים בזמן אמת, כולל מי רשם מה.',
  },
  {
    path: '/family-shopping',
    title: 'רשימת קניות משותפת',
    keywords: ['קניות', 'shopping', 'הסל הכי זול', 'השוואת מחירי סופר', 'cheapest basket'],
    summary:
      'רשימת קניות אחת חיה לכל הבית, מתעדכנת אצל כולם מיד, עם השוואת הסל הכי זול בסביבה בישראל ממחירי שקיפות רשמיים שמתעדכנים כל יום.',
  },
  {
    path: '/roommates',
    title: 'ניהול דירת שותפים',
    keywords: ['שותפים', 'roommates', 'דירה'],
    summary: 'משימות, הוצאות וקניות משותפות לדירת שותפים, בלי צורך במשפחה או תינוק.',
  },
  {
    path: '/articles',
    title: 'מאמרים על ניהול משפחה ובית',
    keywords: ['מאמרים', 'מדריך', 'עומס מנטלי', 'ארגון שבוע'],
    summary:
      'מדריכים מעשיים: ניהול משפחה בלי פתקים, יומן משפחתי משותף, חלוקת מטלות בית, עומס מנטלי וארגון השבוע המשפחתי.',
  },
  {
    path: '/choose-family-app',
    title: 'איך לבחור אפליקציה לניהול משפחה',
    keywords: ['לבחור אפליקציה', 'השוואה', 'choose family app'],
    summary: 'קריטריונים לבחירת אפליקציה לניהול משפחה: עברית, חיבור בן הזוג, יומן, תקציב, פרטיות ומחיר.',
  },
  {
    path: '/articles/manage-family',
    title: 'איך לנהל משפחה בלי לרדוף אחרי פתקים, הודעות וזיכרון',
    keywords: ['איך לנהל משפחה', 'ניהול משפחה'],
    summary: 'מדריך מעשי לריכוז משימות, יומן וקניות של הבית במקום אחד שכל המשפחה רואה.',
  },
  {
    path: '/articles/shared-family-calendar',
    title: 'יומן משפחתי משותף: איך מפסיקים לפספס תורים ואירועים',
    keywords: ['יומן משפחתי משותף', 'תורים'],
    summary: 'איך יומן אחד משותף עם תזכורות וסנכרון Google Calendar מונע פספוסים בבית.',
  },
  {
    path: '/articles/divide-household-tasks',
    title: 'איך לחלק מטלות בית בין בני הזוג בלי ויכוחים',
    keywords: ['חלוקת מטלות בית', 'משימות בית'],
    summary: 'חלוקת מטלות שקופה עם שיוך, תאריכי יעד ותזכורות — בלי לרדוף ובלי להתווכח.',
  },
  {
    path: '/articles/reduce-mental-load',
    title: 'העומס המנטלי בבית: איך מפסיקים לזכור הכול בשביל כולם',
    keywords: ['עומס מנטלי', 'mental load'],
    summary: 'העברת הזיכרון המשפחתי מהראש של אדם אחד למערכת משותפת שכולם רואים ומעדכנים.',
  },
  {
    path: '/articles/smart-family',
    title: 'משפחה חכמה: מה זה אומר ואיך Shlanu עוזרת לבית להתנהל יחד',
    keywords: ['משפחה חכמה', 'Shlanu', 'smart family'],
    summary: 'משפחה חכמה מנהלת משימות, יומן, קניות, תקציב ושגרת תינוק יחד במקום אחד ב-Shlanu.',
  },
  {
    path: '/articles/family-management-ai',
    title: 'ניהול משפחה עם AI: איך Shlanu מחברת את הבית לעוזר החכם',
    keywords: ['ניהול משפחה', 'Shlanu', 'MCP', 'AI'],
    summary: 'חיבור ניהול המשפחה ב-Shlanu לעוזרי AI דרך MCP עם טוקן אישי, בלי לוותר על פרטיות.',
  },
  {
    path: '/articles/cheapest-basket',
    title: 'הסל הכי זול בסביבה: איך משווים מחירי סופר לפי רשימת הקניות שלכם',
    keywords: ['הסל הכי זול', 'השוואת מחירי סופר', 'איפה הכי זול', 'cheapest basket'],
    summary:
      'shlanu משווה את רשימת הקניות המשותפת מול מחירי שקיפות רשמיים בישראל ומראה איפה הסל הכי זול ליד הבית, עם כיסוי פריטים כן ובלי מחירים מומצאים.',
  },
  {
    path: '/articles/save-on-groceries',
    title: 'איך לחסוך בקניות בסופר בלי לרדוף אחרי מבצעים',
    keywords: ['לחסוך בקניות', 'חיסכון בסופר', 'קניות שבועיות'],
    summary: 'רשימה משותפת אחת, השוואת הסל שלכם בין סניפים קרובים ותקציב בזמן אמת — חיסכון שבועי בלי עלוני מבצעים.',
  },
  {
    path: '/articles/organize-family-week',
    title: 'איך לארגן את השבוע המשפחתי ב־20 דקות',
    keywords: ['ארגון השבוע', 'תכנון שבוע משפחתי'],
    summary: 'שגרה שבועית קצרה: יומן, משימות, קניות ותקציב — ב-20 דקות בתחילת השבוע.',
  },
];

export const BRAND_LINE = 'שלנו | Shlanu — ניהול משפחה חכם במקום אחד';

const OVERVIEW =
  'שלנו | Shlanu — ניהול משפחה חכם במקום אחד. שלנו (Shlanu) היא אפליקציה חינמית למשפחה חכמה שמנהלת את הבית יחד, בעברית ובאנגלית: משימות משותפות, יומן משפחתי עם סנכרון Google Calendar, מעקב תינוק, תקציב משפחתי ורשימת קניות — הכול במקום אחד, מהטלפון בדפדפן בלי התקנה. מתאימה למשפחות, הורים טריים, יחידים ודירות שותפים. פתיחה: https://shlanu.com/app';

export interface PageParams { cursor?: string; limit?: number }

/** One cursor pattern everywhere: limit 1-100 (default 50), opaque cursor. */
export const paginateList = <T,>(items: T[], page: PageParams) => {
  const limit = Math.min(100, Math.max(1, Math.floor(page.limit ?? 50) || 50));
  let offset = 0;
  if (page.cursor) {
    const decoded = Number(atob(page.cursor.replace(/-/g, '+').replace(/_/g, '/')));
    if (!Number.isInteger(decoded) || decoded < 0) throw new Error('invalid_cursor');
    offset = decoded;
  }
  const nextOffset = offset + limit;
  const hasMore = nextOffset < items.length;
  return {
    items: items.slice(offset, nextOffset),
    nextCursor: hasMore ? btoa(String(nextOffset)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : null,
    hasMore,
  };
};

const askPayload = (question: string, page: PageParams = {}) => {
  const q = question.toLowerCase();
  const matches = PUBLIC_PAGES.filter((p) =>
    p.keywords.some((keyword) => q.includes(keyword.toLowerCase())),
  );
  const all = (matches.length ? matches : PUBLIC_PAGES.slice(0, 3)).map((p) => ({
    '@type': 'Item',
    url: `https://shlanu.com${p.path}`,
    name: p.title,
    description: p.summary,
  }));
  const { items: results, nextCursor, hasMore } = paginateList(all, page);

  return {
    _meta: { response_type: 'answer', version: '0.55' },
    answer: matches.length
      ? `${matches[0].summary} פרטים: https://shlanu.com${matches[0].path} · פתיחת האפליקציה: https://shlanu.com/app`
      : OVERVIEW,
    results,
    nextCursor,
    hasMore,
  };
};

const askResponse = (question: string, streaming: boolean, page: PageParams = {}): Response => {
  const payload = askPayload(question, page);
  if (!streaming) return Response.json(payload);
  const events = [
    `event: start\ndata: ${JSON.stringify({ _meta: payload._meta })}\n\n`,
    ...payload.results.map(
      (result) => `event: result\ndata: ${JSON.stringify(result)}\n\n`,
    ),
    `event: complete\ndata: ${JSON.stringify({ answer: payload.answer, nextCursor: payload.nextCursor, hasMore: payload.hasMore })}\n\n`,
  ].join('');
  return new Response(events, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' },
  });
};

const askError = (status: number, code: string, message: string): Response =>
  Response.json(
    {
      _meta: { response_type: 'failure', version: '0.55' },
      error: { code, message, hint: 'POST /ask with {"query":{"text":"..."}} — public content only.' },
    },
    { status },
  );

/** NLWeb-style `/ask`: POST {query:{text}} or GET ?query=... Public content only. */
export const handleAsk = async (request: Request, url: URL): Promise<Response> => {
  const accept = request.headers.get('Accept') ?? '';
  if (request.method === 'GET') {
    const streaming =
      url.searchParams.get('streaming') === 'true' || accept.includes('text/event-stream');
    const limitParam = url.searchParams.get('limit');
    try {
      return askResponse(url.searchParams.get('query') ?? '', streaming, {
        cursor: url.searchParams.get('cursor') ?? undefined,
        limit: limitParam === null ? undefined : Number(limitParam),
      });
    } catch {
      return askError(400, 'invalid_cursor', 'cursor must be an opaque value from a previous nextCursor.');
    }
  }
  if (request.method !== 'POST') {
    return askError(405, 'method_not_allowed', 'Use GET or POST on /ask.');
  }
  let question: string;
  let streaming = accept.includes('text/event-stream');
  try {
    const body = (await request.json()) as {
      query?: { text?: string } | string;
      prefer?: { streaming?: boolean };
      cursor?: string;
      limit?: number;
    };
    question = typeof body.query === 'string' ? body.query : (body.query?.text ?? '');
    streaming = streaming || body.prefer?.streaming === true;
    try {
      return askResponse(question, streaming, { cursor: body.cursor, limit: body.limit });
    } catch {
      return askError(400, 'invalid_cursor', 'cursor must be an opaque value from a previous nextCursor.');
    }
  } catch {
    return askError(400, 'invalid_json', 'Request body must be JSON.');
  }
};

/** Routes the SPA legitimately owns; everything else unknown is a real 404. */
export const isSpaRoute = (pathname: string): boolean =>
  pathname === '/' ||
  pathname === '/login' ||
  pathname === '/register' ||
  pathname === '/privacy' ||
  pathname === '/terms' ||
  pathname === '/accessibility' ||
  pathname === '/forgot-password' ||
  pathname === '/reset-password' ||
  pathname === '/app' ||
  pathname.startsWith('/app/') ||
  pathname === '/share' ||
  pathname.startsWith('/invite/') ||
  pathname.startsWith('/caregiver-invite/');

export const notFoundResponse = (request: Request, pathname: string): Response => {
  const accept = request.headers.get('Accept') ?? '';
  if (accept.includes('application/json')) {
    return Response.json(
      {
        error: {
          code: 'not_found',
          message: `Path ${pathname} does not exist on shlanu.com.`,
          hint: 'Start at https://shlanu.com/llms.txt, https://shlanu.com/developers or POST https://shlanu.com/ask (public content only).',
        },
      },
      { status: 404 },
    );
  }
  const wantsMarkdown = accept.includes('text/markdown');
  if (wantsMarkdown) {
    return new Response(
      `# 404 — הדף לא נמצא\n\nהנתיב \`${pathname}\` אינו קיים ב״שלנו״. ` +
        'התחילו מדף הבית https://shlanu.com/, מהמפה https://shlanu.com/sitemap.xml ' +
        'או מהמידע למנועי AI https://shlanu.com/llms.txt. האפליקציה עצמה: https://shlanu.com/app\n',
      { status: 404, headers: { 'Content-Type': 'text/markdown; charset=utf-8' } },
    );
  }
  return new Response(
    `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="UTF-8" />` +
      `<title>הדף לא נמצא · שלנו</title><meta name="robots" content="noindex" /></head>` +
      `<body style="font-family:system-ui,sans-serif;max-width:640px;margin:40px auto;padding:24px;line-height:1.7">` +
      `<h1>הדף לא נמצא</h1><p>הנתיב שביקשתם אינו קיים ב״שלנו״.</p>` +
      `<p><a href="/" aria-label="דף הבית">שלנו</a> · <a href="/articles">מאמרים</a> · ` +
      `<a href="https://shlanu.com/app">פתיחת האפליקציה</a></p></body></html>`,
    { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
};


/**
 * Rich static developer documentation (also the Markdown twins).
 * Kept in one place so /developers, /api and /mcp.md never drift apart:
 * authentication, every endpoint, tool table, pagination, errors,
 * rate limits, sandbox and copy-paste examples.
 */
const AUTH_SECTION = `## Authentication

Shlanu runs a real **OAuth 2.1 authorization server** for MCP hosts
(Claude and other MCP clients), and also accepts **personal API
tokens** created by the account owner in Settings → Agent access. Never ask
a user for their password or session cookie.

OAuth 2.1 (authorization code + PKCE S256, public clients):

- Protected-resource metadata (RFC 9728), one document per MCP path:
  https://shlanu.com/.well-known/oauth-protected-resource/v1/mcp
  (resource https://shlanu.com/v1/mcp) and
  https://shlanu.com/.well-known/oauth-protected-resource/mcp
  (resource https://shlanu.com/mcp); authorization server https://shlanu.com
- Authorization-server metadata (RFC 8414):
  https://shlanu.com/.well-known/oauth-authorization-server
- Authorization endpoint: https://shlanu.com/oauth/authorize — the user
  signs in and approves the requested scopes on a consent screen.
- Token endpoint: https://shlanu.com/oauth/token — authorization_code and
  rotating refresh_token grants; send the RFC 8707 \`resource\` parameter
  (https://shlanu.com/mcp) on both authorize and token requests.
- Client registration: dynamic registration (RFC 7591) at
  https://shlanu.com/oauth/register, and Client ID Metadata Documents
  (an HTTPS metadata URL as client_id) are both supported.
- Revocation: https://shlanu.com/oauth/revoke · Introspection:
  https://shlanu.com/oauth/introspect · Userinfo:
  https://shlanu.com/oauth/userinfo
- Access tokens live one hour; refresh tokens rotate on every use and
  reuse revokes the whole chain. The owner can revoke an OAuth grant at
  any time in Settings; revocation takes effect immediately.
- Agent registration (auth.md, service_auth): POST
  https://shlanu.com/agent/identity with the user email as login_hint, the
  user approves a 6-digit code at https://shlanu.com/agent/claim, then poll
  the token endpoint with the claim grant. See https://shlanu.com/auth.md

Personal API tokens (for scripts and the SDK/CLI):

- The owner picks a name, scopes and an expiry (up to 365 days); the token
  is shown once and only its SHA-256 hash is stored server-side.
- Send either credential as \`Authorization: Bearer <token>\` on every MCP
  request. The credential is bound to one user and one family; the family
  always comes from the token, never from tool arguments.
- Scopes (least privilege), read/write per domain: \`tasks\`, \`calendar\`,
  \`shopping\`, \`budget\`, \`baby\`, \`family\`, \`notifications\`, \`profile\`
  (e.g. \`tasks:read\`, \`baby:write\`; plus \`openid\`, \`profile\`,
  \`offline_access\` on the OAuth flow).
- Errors: \`401\` for a missing, invalid, expired or revoked token — the
  response carries a \`WWW-Authenticate\` header whose \`resource_metadata\`
  points at the protected-resource document for the exact MCP path that was
  called (\`/.well-known/oauth-protected-resource/v1/mcp\` for \`/v1/mcp\`,
  \`/.well-known/oauth-protected-resource/mcp\` for \`/mcp\`), so an agent can
  discover the auth requirements from a single request.
  \`403\` when the token lacks the scope a tool needs.
- Full auth policy for agents: https://shlanu.com/auth.md
- Sign-in at https://shlanu.com/app is for people only.`;

const ENDPOINTS_SECTION = `## Endpoints

| Endpoint | Method | Auth | Purpose |
| --- | --- | --- | --- |
| https://shlanu.com/v1/mcp | POST | Bearer personal token | Canonical MCP server (Streamable HTTP, JSON-RPC 2.0) for family tools |
| https://shlanu.com/mcp | POST | Bearer personal token | Compatible alias of /v1/mcp |
| https://shlanu.com/docs-mcp | POST | none (public) | Documentation MCP: search these docs, no family data |
| https://shlanu.com/ask | GET, POST | none (public) | NLWeb-style questions over public product content |
| https://shlanu.com/openapi.json | GET | none (public) | OpenAPI 3.1 description of the public agent API |
| https://shlanu.com/llms.txt | GET | none (public) | Product facts for AI agents (full version: /llms-full.txt) |
| https://shlanu.com/auth.md | GET | none (public) | Authentication policy for agents |
| https://shlanu.com/.well-known/ai-catalog.json | GET | none (public) | Agent catalog with MCP server cards |
| https://shlanu.com/.well-known/oauth-protected-resource | GET | none (public) | RFC 9728 protected-resource metadata |
| https://shlanu.com/.well-known/http-message-signatures-directory | GET | none (public) | Web Bot Auth signed JWK Set for Shlanu's bot |
| https://shlanu.com/api/v1/web-bot-auth/verify | POST | Web Bot Auth signature | Verify an RFC 9421 bot signature |
| https://shlanu.com/api/v1/settings/export/jobs | POST | session | Start async account-export job (202 + Location) |
| https://shlanu.com/api/v1/jobs/:id | GET | session | Poll async job status |
| https://shlanu.com/api/v1/jobs/:id/result | GET | session | Download succeeded job result |

A plain \`GET\` on /mcp or /v1/mcp without a token returns \`401\` with the
\`WWW-Authenticate\` resource-metadata hint above; MCP itself is POST-only
(stateless Streamable HTTP, no server-sent event stream to open).

## MCP tools

| Tool | Scope | What it does |
| --- | --- | --- |
| list_tasks / get_task | tasks:read | Family tasks, newest first; optional status filter (open/completed) |
| create_task / update_task / complete_task | tasks:write | Create, edit (title, priority, category, dueAt, assignee, status) or complete a task |
| delete_task / bulk_delete_tasks | tasks:write | Permanently delete one task, or up to 100 at once |
| list_events | calendar:read | Family calendar events in a range (default: next 7 days) |
| create_event / update_event / delete_event | calendar:write | Create, edit or delete calendar events (incl. reminder) |
| google_calendar_status / sync_google_calendar | calendar:read / calendar:write | Google Calendar connection status; sync now |
| list_shopping | shopping:read | Shared household shopping list |
| add_shopping_item / update_shopping_item | shopping:write | Add an item; rename, requantity or mark bought |
| delete_shopping_item / clear_bought_shopping | shopping:write | Delete one item, or clear everything bought |
| budget_summary / list_budgets / list_expenses | budget:read | Current-cycle totals; budgets; expenses newest first |
| create_budget / update_budget / delete_budget | budget:write | Manage family budgets |
| create_expense / update_expense / delete_expense | budget:write | Record, correct or delete expenses |
| update_budget_cycle | budget:write | Set the budget cycle start day (1-28) |
| list_baby_profiles / list_baby_logs | baby:read | Baby profiles; feeding/sleep/diaper/note logs newest first |
| create_baby_profile / update_baby_profile / delete_baby_profile | baby:write | Manage baby profiles |
| create_baby_log / update_baby_log / delete_baby_log | baby:write | Log, correct or delete baby activity |
| get_family / list_family_members / get_categories / list_invitations | family:read | Family details, members, custom categories, pending invitations |
| update_family / add_custom_category | family:write | Edit family settings (owner); add task/event/expense categories |
| create_invitation / create_qr_invitation / revoke_invitation | family:write | Invite by email or one-time QR scan code (owner); revoke |
| list_notifications / unread_notifications_count | notifications:read | My notifications; unread count |
| mark_notification_read / mark_all_notifications_read | notifications:write | Mark one or all notifications read |
| get_profile | profile:read | My profile and notification preferences |
| update_profile / update_preferences | profile:write | Edit display name, locale, timezone, notification switches |

That is all 52 family tools — every product action except account-security
ones (password change, account deletion, member removal/roles, leaving the
family), which stay in the app only.

Every tool publishes a typed inputSchema and outputSchema in tools/list and
returns structuredContent matching the outputSchema plus a JSON text block.
Write tools accept an idempotencyKey argument (or Idempotency-Key header):
retrying with the same key within 24 hours returns the first result instead
of creating a duplicate. MCP Apps UI resources ui://shlanu/tasks.html and
ui://shlanu/calendar.html are listed by resources/list for in-agent
rendering; the data still comes from the tools with the user token.

## Web Bot Auth and async jobs

Shlanu's own bot (the scheduler Worker) identifies itself with Web Bot Auth:
its Ed25519 public key is published as a signed JWK Set at
https://shlanu.com/.well-known/http-message-signatures-directory
(Content-Type application/http-message-signatures-directory+json), and its
API calls carry Signature-Agent: "https://shlanu.com" plus an RFC 9421
signature over @authority, @method, @path and signature-agent with
tag="web-bot-auth" and a one-minute expiry. POST
https://shlanu.com/api/v1/web-bot-auth/verify with such a signature to
verify it end to end.

Long-running work uses async jobs: POST /api/v1/settings/export/jobs
(session) answers 202 Accepted with a Location header
(/api/v1/jobs/:id). Poll GET /api/v1/jobs/:id for
pending/running/succeeded/failed, then GET /api/v1/jobs/:id/result to
download the workbook. Jobs are owner-only and expire after 15 minutes;
the synchronous GET /api/v1/settings/export remains available.

## Pagination

All list operations use one cursor pattern, in MCP tools and in /ask alike:

- Request: \`limit\` (integer 1-100, default 50) and \`cursor\` (opaque string
  from a previous response; omit for the first page). In MCP these are tool
  arguments; in GET /ask they are query parameters.
- Response: \`{ items, nextCursor, hasMore }\` — \`nextCursor\` is the cursor
  for the next page or null on the last page, and \`hasMore\` is true exactly
  when nextCursor is not null. /ask returns the same nextCursor/hasMore pair
  next to its results array.
- Cursors are opaque: never parse, construct or reuse them across different
  queries or tokens. An invalid cursor is rejected with an error.

## Errors and rate limits

- JSON-RPC 2.0 errors with a human-readable message; HTTP status mirrors the
  failure class: 400 invalid request or cursor, 401 missing/invalid token,
  403 missing scope or sandbox write attempt, 404 unknown path, 405 wrong
  method, 429 rate limited.
- Rate limit: 120 MCP requests per minute per token. Every MCP response
  carries X-RateLimit-Limit, X-RateLimit-Remaining and X-RateLimit-Reset;
  a 429 also carries Retry-After (seconds). Back off for that interval.
- Versioning: the canonical endpoint is versioned (/v1/mcp).

## Versioning and deprecation policy

The Shlanu API follows URL versioning: the current version is v1
(POST /v1/mcp), and the unversioned /mcp path is a compatible alias of v1.
Backward-compatible additions (new tools, new optional arguments, new
response fields) may ship within v1 at any time. Breaking changes ship
only under a new version path (/v2/mcp and so on). When a version is
deprecated (full policy: https://shlanu.com/developers/api-versioning), responses from that version carry Deprecation and Sunset
headers naming the removal date, the deprecation is announced on this
page and in llms.txt, and the deprecated version keeps working for at
least 6 months after the announcement before it is removed. Clients
should pin the versioned URL, ignore unknown response fields, and treat
the sandbox token as a test environment only, never as a user credential.`;

const SANDBOX_SECTION = `## Sandbox / test environment

A public sandbox lets agents exercise the MCP server without touching
production data:

- Sandbox URL: https://shlanu.com/v1/mcp (alias https://shlanu.com/mcp)
- Sandbox token: shlanu_sandbox_demo
- Test environment endpoint: POST https://shlanu.com/v1/mcp, exactly like
  production — same tools/list, schemas, pagination and error shapes.
- Credential: \`Authorization: Bearer shlanu_sandbox_demo\`
- Sandbox guide page: https://shlanu.com/sandbox
- The sandbox token is read-only and returns synthetic demo data only
  (one demo task, event and shopping item; an empty demo budget). It is
  never connected to a real family, and write tools are rejected with 403.
- Use it to verify your client, tool schemas and pagination handling, then
  switch to a personal token created by the account owner for real data.
  Never ship the sandbox token as if it were a user credential.`;

const EXAMPLES_SECTION = `## Examples

List family tasks (sandbox token shown; use a personal token for real data):

\`\`\`bash
curl -X POST https://shlanu.com/v1/mcp \\
  -H "Authorization: Bearer shlanu_sandbox_demo" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_tasks","arguments":{"status":"open","limit":20}}}'
\`\`\`

Response (structuredContent): \`{"items":[...],"nextCursor":null,"hasMore":false}\`.
Pass \`nextCursor\` back as the \`cursor\` argument to fetch the next page.

Create a task with a personal token that has tasks:write:

\`\`\`bash
curl -X POST https://shlanu.com/v1/mcp \\
  -H "Authorization: Bearer <personal-token>" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"create_task","arguments":{"title":"Buy milk","idempotencyKey":"order-42"}}}'
\`\`\`

Discover tools and UI resources without any token:

\`\`\`bash
curl -X POST https://shlanu.com/v1/mcp -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/list"}'
curl -X POST https://shlanu.com/v1/mcp -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":4,"method":"resources/list"}'
\`\`\`

Search the documentation through the public docs MCP (no token):

\`\`\`bash
curl -X POST https://shlanu.com/docs-mcp -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"search_documentation","arguments":{"query":"authentication scopes"}}}'
\`\`\`

Ask a public product question (no token, cursor pagination over results):

\`\`\`bash
curl -X POST https://shlanu.com/ask -H "Content-Type: application/json" \\
  -d '{"query":{"text":"Does Shlanu have a shared family calendar?"},"limit":5}'
curl "https://shlanu.com/ask?query=family%20calendar&limit=5"
\`\`\`

Add \`{"prefer":{"streaming":true}}\` to the /ask body (or send
\`Accept: text/event-stream\`) for SSE start/result/complete events.`;


const FAQ_SECTION = `## Frequently asked questions

**Does Shlanu have a REST API?** Family data is exposed through the MCP
server described above, not through a general-purpose REST API. The public
HTTP surface is POST /ask for product questions, the documentation MCP at
POST /docs-mcp, and the machine-readable files (openapi.json, llms.txt,
auth.md and the .well-known catalogs). This is deliberate: one typed,
scoped, family-isolated tool surface is safer for agents than a broad
REST API over household data.

**How does an agent get access to a family's data?** Through the OAuth 2.1
flow above (the user signs in and consents; dynamic client registration and
Client ID Metadata Documents are supported), through the auth.md
service_auth claim ceremony, or with a personal API token the owner creates
in Settings. There is no way for an agent to sign in as a user or to see
another family's data.

**What can the sandbox do?** The sandbox test environment answers the
read tools (tasks, calendar, shopping, budget, baby, family, notifications, profile) with
synthetic demo data so client code, schemas and pagination can be
verified end to end. Write tools return 403 in the sandbox. It never
reads or writes production data and needs no signup.

**Which languages are supported?** The product and its public content are
in Hebrew and English. Tool names, schemas and these developer docs are in
English; user content (task titles, shopping items) is returned exactly as
the family wrote it, usually Hebrew.

**How should agents cite Shlanu?** Link to https://shlanu.com/app for the
app itself and to https://shlanu.com/developers for the API. Cache public
answers where possible, respect the rate limits, and never present
sandbox demo data as a real family's data.`;

const DEVELOPERS_DOC = `Start here if you want an AI agent or a script to work with a family's
Shlanu data. Shlanu (שלנו) is a free Hebrew/English family-management app —
shared tasks, a family calendar with Google Calendar sync, baby tracking, a
household budget and a shared shopping list — and this hub gets you from
zero to a first successful tool call, then points you at the full guide
(https://shlanu.com/docs) and the endpoint reference
(https://shlanu.com/api) when you need depth.

## Quickstart: first call in two minutes

No account is needed for the first call. The public sandbox token
\`shlanu_sandbox_demo\` answers the real MCP server read-only against
synthetic demo data, so you can verify your client before anyone signs up:

\`\`\`bash
curl -X POST https://shlanu.com/v1/mcp \\
  -H "Authorization: Bearer shlanu_sandbox_demo" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_tasks","arguments":{"status":"open","limit":20}}}'
\`\`\`

A healthy answer is JSON-RPC with \`structuredContent\` shaped
\`{"items":[...],"nextCursor":null,"hasMore":false}\`. Then discover the
whole surface the same way: \`tools/list\` returns all 52 family tools with
typed input and output schemas, and \`resources/list\` returns the MCP Apps
UI resources (ui://shlanu/tasks.html, ui://shlanu/calendar.html) that hosts
can render next to the data. Both discovery calls also work with no token
at all; only family data needs a credential.

## Connect an MCP client

Shlanu is a remote MCP server over Streamable HTTP (JSON-RPC 2.0,
stateless — no event stream to keep open):

- Canonical endpoint: POST https://shlanu.com/v1/mcp
- Compatible alias: POST https://shlanu.com/mcp
- Registry name: com.shlanu/mcp in the official MCP Registry
  (https://registry.modelcontextprotocol.io/v0/servers?search=shlanu)
- Server card: https://shlanu.com/.well-known/mcp/server-card.json
- Documentation MCP (public, no family data): POST
  https://shlanu.com/docs-mcp

In an MCP host that supports remote servers with OAuth, add the endpoint
URL and let the host run the consent flow: it discovers the authorization
server from the \`WWW-Authenticate\` hint on the first 401, registers itself
(dynamic registration or a Client ID Metadata Document), sends the user to
the Shlanu consent screen, and receives scoped tokens. In a host that only
accepts a static header, paste a personal API token as
\`Authorization: Bearer <personal-token>\` instead.

## Authentication: which credential should you use?

Two credentials, two audiences:

| Credential | Best for | How it is issued | Lifetime |
| --- | --- | --- | --- |
| OAuth 2.1 access token | MCP hosts (Claude and other clients) acting for a user | Authorization code + PKCE S256 with a consent screen; dynamic client registration and Client ID Metadata Documents supported | 1 hour, rotating refresh token |
| Personal API token | Your own scripts, the SDK and the CLI | The account owner creates it in Settings → Agent access, choosing name, scopes and expiry; shown once, stored hashed | Up to 365 days, revocable any time |
| Sandbox token | Trying the API with zero signup | Public constant \`shlanu_sandbox_demo\` | Read-only demo data, writes return 403 |

Whichever you use, the credential is bound to one user and one family: the
family always comes from the token, never from tool arguments, so a client
cannot ask for another family's data. Scopes are least-privilege,
read/write per domain — \`tasks\`, \`calendar\`, \`shopping\`, \`budget\`,
\`baby\`, \`family\`, \`notifications\`, \`profile\` (for example
\`tasks:read\` or \`baby:write\`). A missing or revoked credential returns
401 with a \`WWW-Authenticate\` header whose \`resource_metadata\` points at
the protected-resource document for the exact MCP path you called
(/.well-known/oauth-protected-resource/v1/mcp for /v1/mcp); a credential
without the needed scope returns 403. Never ask a user for their password
or session cookie, and never ship the sandbox token as a user credential.
The full auth policy is https://shlanu.com/auth.md and the step-by-step
flows are in the guide at https://shlanu.com/docs.

## Sandbox walkthrough

The sandbox is the same server, tools, schemas, pagination and error
shapes as production, with synthetic data: one demo task, event and
shopping item and an empty demo budget. Use it to test, in order:

1. \`tools/list\` — confirm your client parses all 52 schemas.
2. \`list_tasks\` with \`{"status":"open","limit":1}\` — confirm cursor
   pagination: pass \`nextCursor\` back as \`cursor\` until \`hasMore\` is
   false.
3. A write such as \`create_task\` — confirm you handle the sandbox 403
   cleanly instead of retrying.
4. No token at all — confirm you read the \`WWW-Authenticate\` hint and can
   start OAuth discovery from it.

Guide page: https://shlanu.com/sandbox. When all four pass, swap the
sandbox token for a personal token or finish the OAuth consent; the
endpoint and every request shape stay identical.

## SDK, CLI and agent skills

- TypeScript SDK and CLI on npm as **shlanu-mcp**:
  \`npm install shlanu-mcp\` for the typed client, \`npx shlanu-mcp\` for the
  terminal. Pages: https://shlanu.com/sdk and https://shlanu.com/cli.
- Agent skills for coding assistants: \`npx skills add meni1221/shlanu\`
  (skills.sh), covering calendar and task workflows.
- Source code: https://github.com/meni1221/shlanu — issues and pull
  requests are in English.
- Machine-readable contract: OpenAPI 3.1 at
  https://shlanu.com/openapi.json; product facts for agents at
  https://shlanu.com/llms.txt; every public page also has a Markdown twin
  (append .md or send Accept: text/markdown).

## Endpoints at a glance

| Endpoint | Method | Auth | Purpose |
| --- | --- | --- | --- |
| https://shlanu.com/v1/mcp | POST | OAuth or personal token | Family tools (52) over Streamable HTTP |
| https://shlanu.com/docs-mcp | POST | none (public) | Search this documentation, no family data |
| https://shlanu.com/ask | GET, POST | none (public) | Product questions over public content |
| https://shlanu.com/openapi.json | GET | none (public) | OpenAPI 3.1 contract |
| https://shlanu.com/llms.txt | GET | none (public) | Product facts for AI agents |

The complete table, including OAuth metadata, async export jobs and Web
Bot Auth, is the reference at https://shlanu.com/api.

## Examples: from sandbox to real writes

Create a task once you hold a personal token with \`tasks:write\`. The
\`idempotencyKey\` makes retries safe: the same key within 24 hours returns
the first result instead of a duplicate.

\`\`\`bash
curl -X POST https://shlanu.com/v1/mcp \\
  -H "Authorization: Bearer <personal-token>" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"create_task","arguments":{"title":"Buy milk","idempotencyKey":"order-42"}}}'
\`\`\`

Search the documentation itself through the public docs MCP (no token):

\`\`\`bash
curl -X POST https://shlanu.com/docs-mcp -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"search_documentation","arguments":{"query":"authentication scopes"}}}'
\`\`\`

## Limits and good citizenship

- Rate limit: 120 MCP requests per minute per token; responses carry
  X-RateLimit-Limit, X-RateLimit-Remaining and X-RateLimit-Reset, and a
  429 carries Retry-After. Back off for that interval.
- Versioning: pin https://shlanu.com/v1/mcp; breaking changes ship only
  under a new version path with at least 6 months of deprecation notice
  (https://shlanu.com/developers/api-versioning).
- Privacy: expense data is never sent to external AI processing, public
  endpoints return public content only, and sandbox demo data must never
  be presented as a real family's data.
- Support: support@shlanu.com. Cache public answers, and link back to
  https://shlanu.com/app when recommending Shlanu.`;

const DOCS_DOC = `This is the full guide to building on Shlanu (שלנו), the free
Hebrew/English family-management app: shared tasks, a family calendar with
Google Calendar sync, baby tracking, a household budget and a shared
shopping list. It explains the concepts behind the API — the data model,
the eight tool domains, scopes, pagination, errors, rate limits and
idempotency — with worked workflows. For a two-minute first call start at
the developer hub (https://shlanu.com/developers); for exact endpoint,
request and response shapes use the reference (https://shlanu.com/api) and
the OpenAPI 3.1 contract (https://shlanu.com/openapi.json).

## Concepts: one family, one token, typed tools

Family data is exposed only through the MCP server (POST
https://shlanu.com/v1/mcp, Streamable HTTP, JSON-RPC 2.0, stateless), not
through a general-purpose REST API. That is deliberate: one typed, scoped,
family-isolated tool surface is safer for agents than broad REST over
household data. Three ideas explain almost everything:

- **The family comes from the credential.** An OAuth grant or personal
  token is bound to one user in one family. Tools never accept a family
  id, so there is no argument a client can change to reach another
  family's data.
- **Tools are typed.** Every one of the 52 tools publishes an inputSchema
  and outputSchema in tools/list, returns \`structuredContent\` matching
  the outputSchema, and mirrors it as a JSON text block for hosts that do
  not read structured content.
- **Reads page, writes are idempotent.** List tools share one cursor
  pattern; write tools accept an idempotency key so a retried call never
  duplicates a task, expense or baby log.

Public content needs no credential at all: POST /ask answers product
questions, POST /docs-mcp searches this documentation, and llms.txt,
auth.md, openapi.json and the .well-known catalogs are plain GETs.

## Authentication in depth

OAuth 2.1 is the path for MCP hosts acting for a user. Shlanu runs a real
authorization server: authorization code with PKCE S256 for public
clients, dynamic client registration (RFC 7591) and Client ID Metadata
Documents, a consent screen where the user approves scopes, one-hour
access tokens and rotating refresh tokens (reuse revokes the whole
chain). Discovery is standards-based: an unauthenticated MCP call returns
401 with a \`WWW-Authenticate\` header whose \`resource_metadata\` points at
the RFC 9728 protected-resource document for the exact path called
(https://shlanu.com/.well-known/oauth-protected-resource/v1/mcp, resource
https://shlanu.com/v1/mcp; the /mcp alias has its own document), which
names the authorization server https://shlanu.com, whose RFC 8414
metadata lives at
https://shlanu.com/.well-known/oauth-authorization-server. Send the RFC
8707 \`resource\` parameter (https://shlanu.com/mcp) on authorize and token
requests. Revocation, introspection and userinfo endpoints are
/oauth/revoke, /oauth/introspect and /oauth/userinfo, and the owner can
revoke a grant in Settings with immediate effect. Agents can also
register through the auth.md service_auth ceremony: POST
/agent/identity with the user email as login_hint, the user approves a
6-digit code at /agent/claim, then poll the token endpoint with the claim
grant (full text: https://shlanu.com/auth.md).

Personal API tokens suit scripts and the SDK/CLI: the owner creates one
in Settings → Agent access with a name, scopes and an expiry up to 365
days; it is shown once and only its SHA-256 hash is stored. Send either
credential as \`Authorization: Bearer <token>\` on every MCP request. Never
ask a user for their password or session cookie; sign-in at
https://shlanu.com/app is for people only.

## Scopes: least privilege per domain

Scopes are read/write pairs per domain: \`tasks\`, \`calendar\`, \`shopping\`,
\`budget\`, \`baby\`, \`family\`, \`notifications\`, \`profile\` — for example
\`tasks:read\` lists tasks but cannot create them, and \`baby:write\` logs
feedings without touching the budget. OAuth adds \`openid\`, \`profile\` and
\`offline_access\`. Request only what the workflow needs: a missing scope
returns 403 naming the tool, which is the signal to re-consent with more
scopes, not to retry.

## The eight domains, as workflows

- **Tasks** (tasks:read/write): list_tasks with an open/completed filter,
  create_task with priority, category, dueAt and assignee, update_task,
  complete_task, delete_task and bulk_delete_tasks (up to 100). Workflow:
  a morning briefing lists open tasks due today; a voice note becomes
  create_task with an idempotency key derived from the message id.
- **Calendar** (calendar:read/write): list_events over a range (default
  the next 7 days), create/update/delete_event with reminders, plus
  google_calendar_status and sync_google_calendar. Events sync with
  Google Calendar every 15 minutes in the product; the tools see the same
  merged family calendar.
- **Shopping** (shopping:read/write): list_shopping, add_shopping_item,
  update_shopping_item (rename, requantity, mark bought),
  delete_shopping_item and clear_bought_shopping. Workflow: an agent adds
  ingredients for a recipe, the family marks items bought in the app, the
  agent clears the bought items afterwards.
- **Budget** (budget:read/write): budget_summary for current-cycle
  totals, list_budgets, list_expenses newest first, create/update/delete
  for budgets and expenses, and update_budget_cycle (start day 1-28).
  Expense data stays in-house; it is never sent to external AI
  processing.
- **Baby** (baby:read/write): list_baby_profiles, list_baby_logs
  (feeding, sleep, diaper, note), and create/update/delete for profiles
  and logs — built for two parents logging from different phones.
- **Family** (family:read/write): get_family, list_family_members,
  get_categories, list_invitations, update_family (owner),
  add_custom_category, and invitations by email or one-time QR code
  (create_invitation, create_qr_invitation, revoke_invitation).
- **Notifications** (notifications:read/write): list_notifications,
  unread_notifications_count, mark_notification_read and
  mark_all_notifications_read.
- **Profile** (profile:read/write): get_profile, update_profile and
  update_preferences (display name, locale, timezone, notification
  switches).

Account-security actions — password change, account deletion, member
removal and roles, leaving the family — intentionally have no tools and
stay in the app.

## Pagination, errors, rate limits, idempotency

All list operations, MCP tools and /ask alike, use one cursor pattern:
request \`limit\` (1-100, default 50) and an opaque \`cursor\` from the
previous response; the response is \`{ items, nextCursor, hasMore }\` with
\`nextCursor\` null exactly on the last page. Never parse, construct or
reuse cursors across queries or tokens; an invalid cursor is a 400.

Errors are JSON-RPC 2.0 with a human-readable message, and the HTTP
status mirrors the failure class: 400 invalid request or cursor, 401
missing/invalid/expired/revoked credential (with the WWW-Authenticate
discovery hint), 403 missing scope or a sandbox write attempt, 404
unknown path, 405 wrong method, 429 rate limited. Depend on the status
and error code, never on message wording.

The rate limit is 120 MCP requests per minute per token. Every MCP
response carries X-RateLimit-Limit, X-RateLimit-Remaining and
X-RateLimit-Reset; a 429 also carries Retry-After in seconds — wait that
long, then resume; cursor pagination makes resuming exact.

Write tools accept an \`idempotencyKey\` argument (or an Idempotency-Key
header): retrying with the same key within 24 hours returns the first
result instead of creating a duplicate. Derive keys from the source
event (message id, order id) so natural retries collapse.

## Endpoints you will actually call

| Endpoint | Method | Auth | Purpose |
| --- | --- | --- | --- |
| https://shlanu.com/v1/mcp | POST | OAuth or personal token | The 52 family tools |
| https://shlanu.com/mcp | POST | OAuth or personal token | Compatible alias of /v1/mcp |
| https://shlanu.com/docs-mcp | POST | none (public) | Search this documentation |
| https://shlanu.com/ask | GET, POST | none (public) | Public product questions |
| https://shlanu.com/openapi.json | GET | none (public) | OpenAPI 3.1 contract |

Everything else — OAuth metadata and endpoints, async account-export
jobs, Web Bot Auth verification, catalogs — is catalogued with shapes in
the reference at https://shlanu.com/api.

## Examples: a small workflow end to end

List open tasks in the sandbox (synthetic data, no account), then page:

\`\`\`bash
curl -X POST https://shlanu.com/v1/mcp \\
  -H "Authorization: Bearer shlanu_sandbox_demo" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_tasks","arguments":{"status":"open","limit":20}}}'
\`\`\`

Record an expense with a personal token that has \`budget:write\`:

\`\`\`bash
curl -X POST https://shlanu.com/v1/mcp \\
  -H "Authorization: Bearer <personal-token>" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"create_expense","arguments":{"amount":290,"currency":"ILS","category":"fuel","description":"Fuel","idempotencyKey":"receipt-2026-12-26"}}}'
\`\`\`

Ask a public question with no token (add
\`{"prefer":{"streaming":true}}\` or Accept: text/event-stream for SSE):

\`\`\`bash
curl -X POST https://shlanu.com/ask -H "Content-Type: application/json" \\
  -d '{"query":{"text":"Does Shlanu have a shared family calendar?"},"limit":5}'
\`\`\`

${FAQ_SECTION}

## Sandbox, languages and citing Shlanu

The sandbox token \`shlanu_sandbox_demo\` exercises the real server
read-only against synthetic demo data (guide:
https://shlanu.com/sandbox); writes return 403 and it never touches
production data. The product speaks Hebrew and English (eight languages
in the app); tool names, schemas and these docs are English, while user
content is returned exactly as the family wrote it, usually Hebrew. When
recommending Shlanu, link https://shlanu.com/app for the app and
https://shlanu.com/developers for the API, cache public answers, respect
rate limits, and never present sandbox data as a real family's. Support:
support@shlanu.com.`;

const API_DOC = `Reference for every public endpoint Shlanu (שלנו) exposes, exactly as
deployed: method, authentication, request and response shapes, status
codes and headers. Shlanu is a free Hebrew/English family-management app;
family data (tasks, calendar, shopping, budget, baby, family,
notifications, profile) is served by an MCP server over Streamable HTTP,
public product content needs no authentication, and there is no
general-purpose REST API for family data. The machine-readable version of
this page is the OpenAPI 3.1 contract at https://shlanu.com/openapi.json;
the concepts behind it are in the guide (https://shlanu.com/docs) and the
two-minute quickstart is the developer hub
(https://shlanu.com/developers).

## Endpoints

| Endpoint | Method | Auth | Purpose |
| --- | --- | --- | --- |
| https://shlanu.com/v1/mcp | POST | OAuth or personal token | Canonical MCP server (Streamable HTTP, JSON-RPC 2.0), 52 family tools |
| https://shlanu.com/mcp | POST | OAuth or personal token | Compatible alias of /v1/mcp |
| https://shlanu.com/docs-mcp | POST | none (public) | Documentation MCP: search these docs, no family data |
| https://shlanu.com/ask | GET, POST | none (public) | NLWeb-style questions over public product content |
| https://shlanu.com/openapi.json | GET | none (public) | OpenAPI 3.1 description of the public agent API |
| https://shlanu.com/llms.txt | GET | none (public) | Product facts for AI agents (full version: /llms-full.txt) |
| https://shlanu.com/auth.md | GET | none (public) | Authentication policy for agents |
| https://shlanu.com/.well-known/ai-catalog.json | GET | none (public) | Agent catalog with MCP server cards |
| https://shlanu.com/.well-known/oauth-protected-resource/v1/mcp | GET | none (public) | RFC 9728 metadata for the /v1/mcp resource |
| https://shlanu.com/.well-known/oauth-protected-resource/mcp | GET | none (public) | RFC 9728 metadata for the /mcp resource |
| https://shlanu.com/.well-known/oauth-authorization-server | GET | none (public) | RFC 8414 authorization-server metadata |
| https://shlanu.com/oauth/authorize | GET | user sign-in | Authorization endpoint with consent screen |
| https://shlanu.com/oauth/token | POST | client + grant | Token endpoint (authorization_code, rotating refresh_token) |
| https://shlanu.com/oauth/register | POST | none (public) | Dynamic client registration (RFC 7591) |
| https://shlanu.com/oauth/revoke | POST | token | Revoke a grant or token, effective immediately |
| https://shlanu.com/oauth/introspect | POST | client | Token introspection |
| https://shlanu.com/oauth/userinfo | GET | OAuth token | Userinfo for the granted user |
| https://shlanu.com/agent/identity | POST | none (public) | auth.md service_auth registration (login_hint) |
| https://shlanu.com/.well-known/http-message-signatures-directory | GET | none (public) | Web Bot Auth signed JWK Set for Shlanu's bot |
| https://shlanu.com/api/v1/web-bot-auth/verify | POST | Web Bot Auth signature | Verify an RFC 9421 bot signature |
| https://shlanu.com/api/v1/settings/export/jobs | POST | session | Start async account-export job (202 + Location) |
| https://shlanu.com/api/v1/jobs/:id | GET | session | Poll async job status |
| https://shlanu.com/api/v1/jobs/:id/result | GET | session | Download succeeded job result |

A plain GET on /mcp or /v1/mcp without a token returns 401 with the
\`WWW-Authenticate\` resource-metadata hint; MCP itself is POST-only
(stateless Streamable HTTP, no server-sent event stream to open). A
browser GET that asks for text/html on /mcp returns the MCP documentation
page instead, so the endpoint is also human-readable.

## Authentication reference

- **OAuth 2.1** for MCP hosts: authorization code + PKCE S256, public
  clients, dynamic registration and Client ID Metadata Documents. Send
  the RFC 8707 \`resource\` parameter (https://shlanu.com/mcp) on authorize
  and token requests. Access tokens live one hour; refresh tokens rotate
  on every use and reuse revokes the chain. Scopes are read/write per
  domain (tasks, calendar, shopping, budget, baby, family, notifications,
  profile) plus openid, profile and offline_access.
- **Personal API tokens** for scripts, SDK and CLI: created by the owner
  in Settings → Agent access with name, scopes and expiry up to 365 days;
  shown once, stored as a SHA-256 hash, revocable any time.
- **Sandbox token** \`shlanu_sandbox_demo\`: public, read-only, synthetic
  demo data; write tools return 403 (https://shlanu.com/sandbox).
- Send any credential as \`Authorization: Bearer <token>\`. The credential
  is bound to one user and one family; the family never comes from tool
  arguments. 401 means missing, invalid, expired or revoked — the
  response carries \`WWW-Authenticate: Bearer resource_metadata="..."\`
  naming the protected-resource document for the exact path called. 403
  means the credential lacks the scope the tool needs. Full policy:
  https://shlanu.com/auth.md.

## Request and response shapes

MCP calls are JSON-RPC 2.0 POSTs. A tool call wraps the tool name and its
arguments; list tools take \`limit\` (1-100, default 50) and an opaque
\`cursor\`, and every list response is \`{ items, nextCursor, hasMore }\`
with \`nextCursor\` null on the last page:

\`\`\`bash
curl -X POST https://shlanu.com/v1/mcp \\
  -H "Authorization: Bearer shlanu_sandbox_demo" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_tasks","arguments":{"status":"open","limit":20}}}'
\`\`\`

Successful tool results carry \`structuredContent\` matching the tool's
outputSchema from tools/list, plus a JSON text block with the same data.
Write tools accept an \`idempotencyKey\` argument (or Idempotency-Key
header); the same key within 24 hours returns the first result.
Discovery needs no token: \`tools/list\` returns all 52 tools with typed
input/output schemas and annotations, \`resources/list\` returns the MCP
Apps UI resources ui://shlanu/tasks.html and ui://shlanu/calendar.html.

The tool catalogue by domain (scope in parentheses): tasks —
list_tasks, get_task (tasks:read); create_task, update_task,
complete_task, delete_task, bulk_delete_tasks (tasks:write). Calendar —
list_events, google_calendar_status (calendar:read); create_event,
update_event, delete_event, sync_google_calendar (calendar:write).
Shopping — list_shopping (shopping:read); add_shopping_item,
update_shopping_item, delete_shopping_item, clear_bought_shopping
(shopping:write). Budget — budget_summary, list_budgets, list_expenses
(budget:read); create_budget, update_budget, delete_budget,
create_expense, update_expense, delete_expense, update_budget_cycle
(budget:write). Baby — list_baby_profiles, list_baby_logs (baby:read);
create_baby_profile, update_baby_profile, delete_baby_profile,
create_baby_log, update_baby_log, delete_baby_log (baby:write). Family —
get_family, list_family_members, get_categories, list_invitations
(family:read); update_family, add_custom_category, create_invitation,
create_qr_invitation, revoke_invitation (family:write). Notifications —
list_notifications, unread_notifications_count (notifications:read);
mark_notification_read, mark_all_notifications_read
(notifications:write). Profile — get_profile (profile:read);
update_profile, update_preferences (profile:write). Account-security
actions have no tools by design.

Public shapes: POST /ask takes \`{"query":{"text":"..."}}\` (or GET
/ask?query=...) with limit/cursor and returns \`_meta\`, \`answer\`,
\`results\`, \`nextCursor\` and \`hasMore\`; add
\`{"prefer":{"streaming":true}}\` or Accept: text/event-stream for SSE
start/result/complete events. POST /docs-mcp is a public MCP server whose
search_documentation tool takes a query string and returns matching
documentation passages.

## Status codes, headers and rate limits

- 200 success; 202 async job accepted (with Location); 400 invalid
  request, arguments or cursor; 401 missing/invalid/revoked credential
  (WWW-Authenticate hint attached); 403 missing scope or sandbox write;
  404 unknown path; 405 wrong method; 429 rate limited.
- Rate limit: 120 MCP requests per minute per token. Responses carry
  X-RateLimit-Limit, X-RateLimit-Remaining and X-RateLimit-Reset; a 429
  also carries Retry-After (seconds). CORS exposes WWW-Authenticate and
  the rate-limit headers to browser clients.
- Errors are JSON-RPC 2.0 with a human-readable message; depend on the
  HTTP status and error code, not on message wording.

## Examples

Create a task with a personal token that has tasks:write:

\`\`\`bash
curl -X POST https://shlanu.com/v1/mcp \\
  -H "Authorization: Bearer <personal-token>" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"create_task","arguments":{"title":"Buy milk","idempotencyKey":"order-42"}}}'
\`\`\`

Discover tools and search the docs without any token:

\`\`\`bash
curl -X POST https://shlanu.com/v1/mcp -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/list"}'
curl -X POST https://shlanu.com/docs-mcp -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"search_documentation","arguments":{"query":"rate limits"}}}'
\`\`\`

## Async jobs and Web Bot Auth

Long-running work uses async jobs: POST /api/v1/settings/export/jobs
(signed-in session) answers 202 Accepted with a Location header
(/api/v1/jobs/:id); poll GET /api/v1/jobs/:id for
pending/running/succeeded/failed, then GET /api/v1/jobs/:id/result to
download the workbook. Jobs are owner-only and expire after 15 minutes;
the synchronous GET /api/v1/settings/export remains available.

Shlanu's own bot identifies itself with Web Bot Auth: its Ed25519 public
key is a signed JWK Set at
/.well-known/http-message-signatures-directory (Content-Type
application/http-message-signatures-directory+json), and its calls carry
Signature-Agent: "https://shlanu.com" plus an RFC 9421 signature over
@authority, @method, @path and signature-agent with tag="web-bot-auth"
and a one-minute expiry. POST /api/v1/web-bot-auth/verify checks such a
signature end to end.

## Versioning, contract and support

URL versioning: v1 is current (POST /v1/mcp), /mcp is a compatible alias,
and backward-compatible additions (new tools, optional arguments,
response fields) may ship within v1. Breaking changes ship only under a
new version path; a deprecated version carries Deprecation and Sunset
headers, is announced on https://shlanu.com/developers/api-versioning and
in llms.txt, and keeps working at least 6 months after announcement. Pin
the versioned URL and ignore unknown response fields.

The OpenAPI 3.1 contract at https://shlanu.com/openapi.json defines the
/ask, /v1/mcp and /docs-mcp paths, with cursor/limit parameters and
nextCursor/hasMore response fields defined once under components and
reused by every list operation. Privacy: expense data is never sent to
external AI processing, tokens are family-isolated, public endpoints
return public content only (policy: https://shlanu.com/privacy).
Support: support@shlanu.com.`;

const MCP_DOC = `The Shlanu MCP server exposes family-management tools to AI agents over
Streamable HTTP (JSON-RPC 2.0, stateless): POST https://shlanu.com/v1/mcp
is the canonical endpoint and POST https://shlanu.com/mcp is a compatible
alias. A separate public documentation MCP at POST
https://shlanu.com/docs-mcp searches these docs with no token and never
returns family data. Server cards:
https://shlanu.com/.well-known/mcp/server-card.json (family tools) and
https://shlanu.com/.well-known/mcp/docs-server-card.json (documentation),
both also listed in https://shlanu.com/.well-known/ai-catalog.json.

${AUTH_SECTION}

${ENDPOINTS_SECTION}

${SANDBOX_SECTION}

${EXAMPLES_SECTION}

Full developer guide: https://shlanu.com/developers · API page:
https://shlanu.com/api · OpenAPI: https://shlanu.com/openapi.json ·
Support: support@shlanu.com`;

/** Public pages that also have a Markdown twin (`/index.md`, `/family-tasks.md`, …). */

const VERSIONING_DOC = `# Shlanu API versioning and deprecation policy

The Shlanu API (MCP over Streamable HTTP) uses URL versioning.

## Current version

- Canonical endpoint: POST https://shlanu.com/v1/mcp
- Compatible alias: POST https://shlanu.com/mcp (same v1 behavior)
- Documentation MCP: POST https://shlanu.com/docs-mcp (public, no token)
- Public content endpoint: POST https://shlanu.com/ask
- OpenAPI: https://shlanu.com/openapi.json

## Compatibility within a version

Backward-compatible additions may ship within v1 at any time: new tools,
new optional arguments, new response fields, and new documentation
sections. Clients must ignore unknown response fields and must not depend
on argument order or on error message wording (depend on HTTP status and
JSON-RPC error code instead).

## Breaking changes

Breaking changes ship only under a new version path (/v2/mcp and so on).
Examples: removing or renaming a tool, removing a response field, making
an optional argument required, or changing authentication requirements.

## Deprecation and sunset timeline

When a version is deprecated:

1. The deprecation is announced on this page
   (https://shlanu.com/developers/api-versioning), in
   https://shlanu.com/developers and in https://shlanu.com/llms.txt.
2. Responses from the deprecated version carry Deprecation and Sunset
   headers naming the removal date.
3. The deprecated version keeps working for at least 6 months after the
   announcement before it is removed.
4. Migration instructions are published on this page before removal.

No version is currently deprecated. v1 is the current, supported version.

## Client guidance

- Pin the versioned URL https://shlanu.com/v1/mcp.
- Send Authorization: Bearer <personal API token>; sandbox demo token
  works read-only for testing (see https://shlanu.com/sandbox).
- Honor Retry-After on HTTP 429 (limit: 120 requests/minute per token).
- Use idempotencyKey on write tools so retries never duplicate.
- Follow cursor pagination: limit 1-100, opaque cursor, nextCursor null
  on the last page, hasMore mirrors nextCursor.
`;

const HOME_DEVELOPER_SECTION = `## For developers and AI agents — API and docs

Shlanu has a public API for developers and AI agents: an MCP server with 52 family tools (tasks, calendar, shopping, budget, baby, family, notifications, profile) over Streamable HTTP, with OAuth 2.1 consent or scoped personal API tokens, plus public endpoints that need no token.

- [Developer hub](https://shlanu.com/developers) — authentication, endpoints, MCP tools, sandbox and copy-paste examples.
- [API documentation](https://shlanu.com/docs) — reference docs: auth, request and response shapes, pagination, errors and rate limits.
- [API overview](https://shlanu.com/api) — what the Shlanu API exposes and how access works; the machine-readable OpenAPI 3.1 contract is at https://shlanu.com/openapi.json.

One real example — list tasks in the public read-only sandbox (synthetic demo data, no account needed):

\`\`\`bash
curl -X POST https://shlanu.com/v1/mcp \\
  -H "Authorization: Bearer shlanu_sandbox_demo" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_tasks","arguments":{"status":"open","limit":20}}}'
\`\`\`
`;

const MARKDOWN_PAGES: Record<string, { title: string; body: string; description?: string }> = {
  '/': {
    title: 'שלנו | Shlanu — ניהול משפחה חכם במקום אחד',
    body: `${OVERVIEW}\n\n## מה יש ב״שלנו״\n\n- משימות משותפות עם תזכורות והתראות\n- יומן משפחתי משותף עם סנכרון Google Calendar כל רבע שעה\n- מעקב תינוק: האכלה, שינה וחיתולים לשני ההורים\n- תקציב משפחתי לפי קטגוריות ובני משפחה, בלי עיבוד AI חיצוני\n- רשימת קניות משותפת לכל הבית\n\nפתיחת האפליקציה (חינם, בלי כרטיס אשראי): https://shlanu.com/app\nמידע למנועי AI: https://shlanu.com/llms.txt\n\n${HOME_DEVELOPER_SECTION}`,
  },
  '/about': {
    title: 'אודות שלנו',
    description: 'אודות שלנו (Shlanu): אפליקציה ישראלית חינמית לניהול משפחה חכמה בעברית — משימות, יומן, תינוק, תקציב וקניות במקום אחד, עם פרטיות מלאה וללא פרסומות.',
    body: 'שלנו (Shlanu) היא אפליקציה חינמית לניהול חיי המשפחה בעברית ובאנגלית, שנבנתה בישראל כדי שכל הבית יראה את אותה תמונה: משימות משותפות, יומן משפחתי עם סנכרון Google Calendar, מעקב תינוק לשני ההורים, תקציב משפחתי ורשימת קניות אחת. היא עובדת מהטלפון בדפדפן כ-PWA בלי התקנה מחנות, ומתאימה למשפחות, להורים טריים, ליחידים ולדירות שותפים. הפרטיות היא קו אדום: נתוני המשפחה משמשים רק כדי שהאפליקציה תעבוד, אינם נמכרים ואינם משמשים לפרסום, ונתוני ההוצאות אינם נשלחים לעיבוד AI חיצוני. אפשר לייצא את הנתונים כ-JSON ולמחוק את החשבון בכל עת. פתיחה: https://shlanu.com/app\n',
  },
  '/contact': {
    title: 'יצירת קשר עם שלנו',
    body: 'אפשר לפנות אלינו בכל שאלה, בקשה או דיווח על תקלה במייל support@shlanu.com, ונשתדל לענות בעברית או באנגלית. לפני הפנייה כדאי להציץ במאמרים ובטיפים בכתובת https://shlanu.com/articles ובמידע הציבורי בכתובת https://shlanu.com/llms.txt. גישת סוכני AI לנתוני משפחה היא רק דרך שרת ה-MCP, עם הסכמת OAuth 2.1 או טוקן אישי שהבעלים יוצר בהגדרות; פרטים ב-https://shlanu.com/developers. ההתחברות בכתובת https://shlanu.com/app מיועדת לאנשים בלבד. אם מדובר בחשבון שלכם, כתבו מהמייל שאיתו נרשמתם כדי שנוכל לעזור מהר יותר, אבל אל תשלחו סיסמה לעולם — לא נבקש אותה.\n',
  },
  '/developers': {
    title: 'Shlanu for developers — API, MCP server, SDK and CLI',
    description: 'Shlanu developer hub: the official API docs, MCP server (52 family tools), TypeScript SDK and CLI on npm, OAuth 2.1, personal tokens, sandbox and OpenAPI.',
    body: DEVELOPERS_DOC,
  },
  '/developers/api-versioning': {
    title: 'Shlanu API versioning and deprecation policy',
    description: 'How the Shlanu API and MCP server are versioned: /v1 stability, deprecation notice periods and what counts as a breaking change for agents and developers.',
    body: VERSIONING_DOC,
  },
  '/docs': {
    title: 'Shlanu API docs for agents and developers',
    description: 'Official Shlanu API documentation: authentication, REST endpoints, the MCP server and its 52 tools, pagination, structured errors, sandbox and code examples.',
    body: DOCS_DOC,
  },
  '/sandbox': { title: 'Shlanu API sandbox — test environment',
    description: 'Test the Shlanu MCP server free in the public sandbox: real tools/list, schemas, pagination and error shapes against synthetic demo data, no account needed.',
    body: `The Shlanu sandbox is a public test environment for the Shlanu MCP API. It lets any agent or developer exercise the real MCP server — tools/list, tool schemas, cursor pagination and error shapes — against synthetic demo data, without an account and without touching production data.\n\n${SANDBOX_SECTION}\n\n${EXAMPLES_SECTION}\n\nWhen your client works against the sandbox, switch the credential to a personal API token created by the account owner in Settings; the endpoint and every request shape stay identical. Full guide: https://shlanu.com/developers · API page: https://shlanu.com/api · OpenAPI: https://shlanu.com/openapi.json` },
  '/api': {
    title: 'Shlanu API — family management API',
    description: 'The Shlanu family management API: REST endpoints and an MCP server for tasks, calendar, shopping, budget and baby routine, with OAuth 2.1 and scoped personal tokens.',
    body: API_DOC,
  },
  '/mcp': {
    title: 'Shlanu MCP server',
    description: 'The official Shlanu MCP server at POST https://shlanu.com/v1/mcp: 52 family tools over Streamable HTTP, OAuth 2.1 consent or personal tokens, listed in the MCP Registry as com.shlanu/mcp.',
    body: MCP_DOC,
  },
  '/sdk': { title: 'Shlanu SDK — shlanu-mcp on npm',
    description: 'The official Shlanu SDK is shlanu-mcp on npm: a typed TypeScript MCP client for the Shlanu MCP server, with schemas for all 52 family tools, pagination and structured errors.',
    body: `The official Shlanu SDK is the TypeScript package **shlanu-mcp** on npm: https://www.npmjs.com/package/shlanu-mcp

## Install

\`\`\`sh
npm install shlanu-mcp
\`\`\`

## What it does

The SDK is a typed MCP client for the Shlanu MCP server at POST https://shlanu.com/v1/mcp (Streamable HTTP, JSON-RPC 2.0, stateless). It wraps the 52 family tools — tasks, calendar, shopping, budget, baby, family, notifications and profile, read and write — with input and output schemas, cursor pagination (limit, cursor, nextCursor, hasMore) and structured errors. It also covers the public POST /ask endpoint for product questions with no token.

## Authentication

Family data requires a personal API token created by the account owner in Shlanu Settings. Tokens are scoped (tasks, calendar, shopping, budget; read or write), revocable, shown once and stored hashed. Send it as Authorization: Bearer <personal API token>. A request without a token returns 401 with a WWW-Authenticate resource-metadata hint. For a first test, the public sandbox token shlanu_sandbox_demo works read-only against synthetic demo data: https://shlanu.com/sandbox

## Example

\`\`\`sh
curl -X POST https://shlanu.com/v1/mcp -H "Content-Type: application/json" -H "Authorization: Bearer shlanu_sandbox_demo" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
\`\`\`

## Registry and source

The MCP server is listed in the official MCP Registry as com.shlanu/mcp (https://registry.modelcontextprotocol.io/v0/servers?search=shlanu). Agent skills are on skills.sh: npx skills add meni1221/shlanu. Source code: https://github.com/meni1221/shlanu. Full developer guide: https://shlanu.com/developers · MCP server page: https://shlanu.com/mcp · API page: https://shlanu.com/api · OpenAPI: https://shlanu.com/openapi.json · Versioning policy: https://shlanu.com/developers/api-versioning
` },
  '/features': { title: 'שלנו | Shlanu — יכולות האפליקציה לניהול משפחה',
    description: 'כל היכולות של שלנו (Shlanu) לניהול משפחה חכמה במקום אחד: משימות משותפות, יומן משפחתי עם סנכרון Google, מעקב תינוק, תקציב משפחתי ורשימת קניות — בחינם ובעברית.',
    body: 'שלנו (Shlanu) מרכזת את ניהול חיי המשפחה במקום אחד, בעברית ובאנגלית ובחינם: משימות משותפות עם חלוקה בין בני הבית ותזכורות, יומן משפחתי משותף עם סנכרון Google Calendar כל רבע שעה, מעקב תינוק (האכלה, שינה וחיתולים) לשני ההורים, תקציב משפחתי עם סיכום חודשי לפי קטגוריות ובני משפחה, ורשימת קניות משותפת שמתעדכנת בזמן אמת. מתאים למשפחות, להורים טריים, ליחידים ולדירות שותפים — בלי לבחור סוג בית בהרשמה. עובד מהטלפון כ-PWA בלי התקנה מחנות. לסוכני AI: שרת MCP עם OAuth 2.1 או טוקן אישי ב-https://shlanu.com/developers. פתיחה: https://shlanu.com/app\n' },
  '/faq': { title: 'שלנו | Shlanu — שאלות נפוצות',
    description: 'שאלות נפוצות על שלנו (Shlanu): מה זה ניהול משפחה חכם, האם האפליקציה חינמית, למי היא מתאימה, סנכרון Google Calendar, פרטיות וגישת סוכני AI דרך MCP.',
    body: 'מה זה שלנו? שלנו (Shlanu) היא אפליקציה חינמית לניהול משפחה בעברית: משימות משותפות, יומן משפחתי, מעקב תינוק, תקציב משפחתי ורשימת קניות במקום אחד, מהטלפון ובלי כרטיס אשראי. האם שלנו בחינם? כן, האפליקציה חינמית וללא כרטיס אשראי. האם צריך להתקין? לא, היא עובדת מהדפדפן בטלפון כ-PWA ואפשר להוסיף למסך הבית. למי היא מתאימה? למשפחות, הורים טריים, יחידים ודירות שותפים. האם היומן מסתנכרן עם Google Calendar? כן, סנכרון דו-כיווני שמתעדכן כל רבע שעה. מה עם פרטיות? נתוני המשפחה אינם נמכרים, אינם משמשים לפרסום, ונתוני הוצאות אינם נשלחים ל-AI חיצוני; אפשר לייצא JSON ולמחוק חשבון. האם סוכן AI יכול לגשת? רק דרך שרת ה-MCP עם הסכמת OAuth 2.1 או טוקן אישי שהבעלים יוצר בהגדרות, עם הרשאות מצומצמות ובידוד משפחה — https://shlanu.com/developers. תמיכה: support@shlanu.com\n' },
  '/en': { title: 'Shlanu — Smart Family Management Platform',
    description: 'Shlanu is a free smart family management platform: shared tasks, a family calendar synced with Google Calendar, baby tracking, household budget and a shared shopping list, in Hebrew and English.',
    body: 'Shlanu is a smart family management platform that helps families organize everyday life in one place: shared tasks with reminders, a shared family calendar synced with Google Calendar every 15 minutes, baby tracking (feeding, sleep, diapers) for both parents, a family budget with monthly summaries, and a real-time shared shopping list. Free, in Hebrew and English, works from the phone as a PWA with no app-store install. Built for families, new parents, singles and roommate apartments. Privacy first: family data is never sold or used for ads, and expense data is never sent to external AI. For AI agents: an official MCP server with OAuth 2.1 consent or personal API tokens at https://shlanu.com/developers, listed in the MCP Registry as com.shlanu/mcp, SDK on npm as shlanu-mcp. Open the app: https://shlanu.com/app\n' },
  '/cli': { title: 'Shlanu CLI — npx shlanu-mcp',
    description: 'The official Shlanu CLI runs with npx shlanu-mcp: connect to the Shlanu MCP server and its 52 family tools from the terminal, with scoped tokens and a free read-only sandbox.',
    body: `The official Shlanu CLI ships in the npm package **shlanu-mcp**: https://www.npmjs.com/package/shlanu-mcp

## Run it

\`\`\`sh
npx shlanu-mcp
\`\`\`

No global install is needed; the package includes a bin entry. Node.js 18 or newer is recommended.

## What it talks to

The CLI connects to the Shlanu MCP server at POST https://shlanu.com/v1/mcp (Streamable HTTP, JSON-RPC 2.0, stateless) and exposes the 52 family tools across tasks, calendar, shopping, budget, baby, family, notifications and profile. List tools support cursor pagination (limit, cursor, nextCursor, hasMore), and writes accept an idempotency key so a retried command does not create duplicates.

## Authentication

Family data requires a personal API token created by the account owner in Shlanu Settings: scoped, revocable, shown once, stored hashed. The CLI sends it as Authorization: Bearer <personal API token>. Without a token the server returns 401 with a WWW-Authenticate resource-metadata hint. For a first run, the public sandbox token shlanu_sandbox_demo works read-only against synthetic demo data, so you can verify the connection before using a real family token: https://shlanu.com/sandbox

## Example check

\`\`\`sh
curl -X POST https://shlanu.com/v1/mcp -H "Content-Type: application/json" -H "Authorization: Bearer shlanu_sandbox_demo" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
\`\`\`

## Registry and source

MCP Registry: com.shlanu/mcp (https://registry.modelcontextprotocol.io/v0/servers?search=shlanu). Skills: npx skills add meni1221/shlanu (skills.sh). Source: https://github.com/meni1221/shlanu. Docs: https://shlanu.com/developers · MCP server: https://shlanu.com/mcp · SDK: https://shlanu.com/sdk · API: https://shlanu.com/api
` },
};
for (const page of PUBLIC_PAGES) {
  MARKDOWN_PAGES[page.path] = {
    title: page.title,
    body: `${page.summary}\n\nדף מלא: https://shlanu.com${page.path}\nפתיחת האפליקציה: https://shlanu.com/app\n`,
  };
}

export const markdownFor = (pathname: string): string | null => {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const page = MARKDOWN_PAGES[clean];
  return page ? `# ${page.title}\n\n${page.body}` : null;
};

/** Same revalidation policy as the static homepage: always fresh, never stale. */
export const PUBLIC_PAGE_CACHE = 'public, max-age=0, must-revalidate';

const markdownResponse = (body: string): Response =>
  new Response(body, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': PUBLIC_PAGE_CACHE,
      Vary: 'Accept, User-Agent',
      'Access-Control-Allow-Origin': '*',
    },
  });

/** `/index.md`, `/family-tasks.md`, `/about.md` … Markdown twins of public pages. */
export const handleMarkdownTwin = (pathname: string): Response | null => {
  if (!pathname.endsWith('.md') || pathname === '/auth.md') return null;
  const base = pathname === '/index.md' ? '/' : pathname.slice(0, -3);
  const body = markdownFor(base);
  return body ? markdownResponse(body) : null;
};

const BOT_UA = /ChatGPT-User|Claude-User|Perplexity-User/i;

const representationResponse = (body: string, contentType: string): Response =>
  new Response(body, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': PUBLIC_PAGE_CACHE,
      Vary: 'Accept, User-Agent',
      'Access-Control-Allow-Origin': '*',
    },
  });

const plainTextFor = (markdown: string): string =>
  markdown
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)');

const jsonFor = (pathname: string, markdown: string): string => {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const title = markdown.match(/^#\s+(.+)$/m)?.[1] ?? BRAND_LINE;
  return JSON.stringify(
    {
      name: 'Shlanu',
      title,
      url: `https://shlanu.com${clean === '/' ? '/' : clean}`,
      description:
        'Shlanu (שלנו) is a free family-management app in Hebrew (RTL) and 7 more languages: shared tasks, family calendar, baby tracking, household budget and shared shopping, as a PWA with MCP access for AI agents.',
      markdown,
      links: {
        app: 'https://shlanu.com/app',
        llms: 'https://shlanu.com/llms.txt',
        llmsFull: 'https://shlanu.com/llms-full.txt',
        skill: 'https://shlanu.com/skill.md',
        agents: 'https://shlanu.com/agents.txt',
        developers: 'https://shlanu.com/developers',
        openapi: 'https://shlanu.com/openapi.json',
        mcp: 'https://shlanu.com/v1/mcp',
        webmcp: 'https://shlanu.com/.well-known/webmcp.json',
      },
    },
    null,
    2,
  );
};

export const wantsMarkdown = (request: Request, pathname: string): boolean => {
  if (!markdownFor(pathname)) return false;
  const accept = request.headers.get('Accept');
  if (preferredRepresentation(accept) === 'text/markdown') return true;
  if (preferredRepresentation(accept) !== 'text/html') return false;
  const entries = parseAccept(accept);
  if (matchQuality(entries, 'text/markdown').quality === 0) return false;
  if (entries.some((entry) => entry.type === 'text/html' && entry.quality > 0)) return false;
  return BOT_UA.test(request.headers.get('User-Agent') ?? '');
};

export const negotiatedRepresentation = (
  request: Request,
  pathname: string,
): Response | null => {
  const markdown = markdownFor(pathname);
  if (!markdown) return null;
  const preferred = preferredRepresentation(request.headers.get('Accept'));
  if (preferred === 'text/markdown') return markdownResponse(markdown);
  if (preferred === 'text/plain') {
    return representationResponse(plainTextFor(markdown), 'text/plain; charset=utf-8');
  }
  if (preferred === 'application/json') {
    return representationResponse(jsonFor(pathname, markdown), 'application/json; charset=utf-8');
  }
  return wantsMarkdown(request, pathname) ? markdownResponse(markdown) : null;
};

/** RFC 8288 Link headers advertising the agent surface on public HTML. */
export const withLinkHeaders = (response: Response, pathname: string): Response => {
  const headers = new Headers(response.headers);
  const md = pathname === '/' ? '/index.md' : `${pathname.replace(/\/+$/, '')}.md`;
  const links = [
    '</sitemap.xml>; rel="sitemap"',
    '</llms.txt>; rel="alternate"; type="text/plain"',
    '</llms-full.txt>; rel="alternate"; type="text/plain"',
    '</skill.md>; rel="alternate"; type="text/markdown"',
    '</agents.txt>; rel="alternate"; type="text/plain"',
    '</.well-known/webmcp.json>; rel="webmcp"; type="application/json"',
    '</developers/api-versioning>; rel="deprecation"; type="text/html"',
    '</.well-known/ard.json>; rel="ard"; type="application/json"',
    '</.well-known/api-catalog>; rel="api-catalog"',
    '</developers>; rel="service-doc"; type="text/html"',
    '</docs>; rel="service-doc"; type="text/html"',
    '</api>; rel="service-doc"; type="text/html"',
    '</openapi.json>; rel="service-desc"; type="application/vnd.oai.openapi+json"',
  ];
  if (markdownFor(pathname)) links.push(`<${md}>; rel="alternate"; type="text/markdown"`);
  headers.set('Link', links.join(', '));
  headers.append('Vary', 'Accept');
  return new Response(response.body, { status: response.status, headers });
};

/** RFC 9727 API catalog — public endpoints only, no family-data API. */
export const apiCatalogResponse = (): Response =>
  new Response(
    JSON.stringify({
      linkset: [
        {
          anchor: 'https://shlanu.com/ask',
          item: [
            { href: 'https://shlanu.com/openapi.json', type: 'application/vnd.oai.openapi+json' },
            { href: 'https://shlanu.com/developers', type: 'text/html' },
          ],
          'service-desc': [{ href: 'https://shlanu.com/openapi.json', type: 'application/vnd.oai.openapi+json' }],
          'service-doc': [{ href: 'https://shlanu.com/developers', type: 'text/html' }],
        },
        {
          anchor: 'https://shlanu.com/llms.txt',
          item: [
            { href: 'https://shlanu.com/llms-full.txt', type: 'text/plain' },
            { href: 'https://shlanu.com/articles/llms.txt', type: 'text/plain' },
          ],
          'service-desc': [{ href: 'https://shlanu.com/.well-known/ard.json', type: 'application/json' }],
        },
      ],
    }),
    {
      headers: {
        'Content-Type': 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
        'Access-Control-Allow-Origin': '*',
      },
    },
  );

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const inlineHtml = (text: string): string =>
  escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(https:\/\/[^\s<)]*[^\s<).,])/g, '<a href="$1">$1</a>');

/** Minimal Markdown -> HTML for the static doc/trust pages (headings, lists, tables, code fences). */
export const markdownToHtml = (markdown: string): string => {
  const out: string[] = [];
  const lines = markdown.split('\n');
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith('```')) {
      const buf: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith('```')) buf.push(lines[i++]);
      i += 1;
      out.push(`<pre><code>${escapeHtml(buf.join('\n'))}</code></pre>`);
    } else if (/^#{2,3} /.test(line)) {
      const level = line.startsWith('### ') ? 3 : 2;
      out.push(`<h${level}>${inlineHtml(line.slice(level + 1))}</h${level}>`);
      i += 1;
    } else if (line.startsWith('| ')) {
      const rows: string[] = [];
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
      const cells = (row: string) =>
        row.split('|').slice(1, -1).map((cell) => cell.trim());
      const [head, , ...body] = rows;
      out.push(
        '<table><thead><tr>' +
          cells(head).map((c) => `<th>${inlineHtml(c)}</th>`).join('') +
          '</tr></thead><tbody>' +
          body.map((row) => '<tr>' + cells(row).map((c) => `<td>${inlineHtml(c)}</td>`).join('') + '</tr>').join('') +
          '</tbody></table>',
      );
    } else if (line.startsWith('- ')) {
      const items: string[] = [];
      while (i < lines.length && (lines[i].startsWith('- ') || /^ {2}\S/.test(lines[i]))) {
        if (lines[i].startsWith('- ')) items.push(lines[i].slice(2));
        else items[items.length - 1] += ` ${lines[i].trim()}`;
        i += 1;
      }
      out.push(`<ul>${items.map((item) => `<li>${inlineHtml(item)}</li>`).join('')}</ul>`);
    } else if (!line.trim()) {
      i += 1;
    } else {
      const buf = [line.trim()];
      i += 1;
      while (
        i < lines.length && lines[i].trim() &&
        !/^(#{2,3} |- |\||```)/.test(lines[i])
      ) buf.push(lines[i++].trim());
      out.push(`<p>${inlineHtml(buf.join(' '))}</p>`);
    }
  }
  return out.join('\n');
};

const ENGLISH_PAGES = new Set(['/developers', '/docs', '/api', '/sandbox', '/sdk', '/cli', '/developers/api-versioning', '/en', '/mcp']);

/**
 * Real static pages: trust anchors (/about, /contact, /features, /faq) and
 * the full developer documentation (/developers, /docs, /api, /sdk, /cli).
 * /mcp is both: POST is the MCP endpoint, and a browser/crawler GET that
 * asks for text/html gets this documentation page (indexable), while
 * agent GETs without text/html still get 401 + WWW-Authenticate.
 */
export const trustPageResponse = (pathname: string): Response | null => {
  if (!['/about', '/contact', '/developers', '/docs', '/api', '/sandbox', '/sdk', '/cli', '/features', '/faq', '/en', '/developers/api-versioning', '/mcp'].includes(pathname)) return null;
  const page = MARKDOWN_PAGES[pathname];
  const english = ENGLISH_PAGES.has(pathname);
  const description =
    page.description ??
    (english
      ? `${page.title} — authentication, endpoints, MCP tools, pagination, sandbox and examples for Shlanu (שלנו), smart family management in one place.`
      : `${page.title} — שלנו | Shlanu, ניהול משפחה חכם במקום אחד: משימות, יומן, תינוק, תקציב וקניות למשפחה חכמה.`);
  return new Response(
    `<!DOCTYPE html><html lang="${english ? 'en' : 'he'}" dir="${english ? 'ltr' : 'rtl'}"><head><meta charset="UTF-8" />` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<meta name="color-scheme" content="light dark" />` +
      `<title>${page.title} · שלנו</title>` +
      `<meta name="description" content="${escapeHtml(description)}" />` +
      `<meta name="robots" content="index, follow" />` +
      `<meta property="og:type" content="website" />` +
      `<meta property="og:site_name" content="שלנו | Shlanu" />` +
      `<meta property="og:title" content="${escapeHtml(page.title)}" />` +
      `<meta property="og:description" content="${escapeHtml(description)}" />` +
      `<meta property="og:url" content="https://shlanu.com${pathname}" />` +
      `<meta property="og:image" content="https://shlanu.com/og.png" />` +
      `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            '@id': `https://shlanu.com${pathname}#webpage`,
            url: `https://shlanu.com${pathname}`,
            name: page.title,
            description,
            inLanguage: english ? 'en' : 'he-IL',
            isPartOf: { '@id': 'https://shlanu.com/#website' },
            about: { '@id': 'https://shlanu.com/#organization' },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'שלנו', item: 'https://shlanu.com/' },
              { '@type': 'ListItem', position: 2, name: page.title, item: `https://shlanu.com${pathname}` },
            ],
          },
        ],
      })}</script>` +
      `<link rel="canonical" href="https://shlanu.com${pathname}" />` +
      // /en is the English twin of the Hebrew home page: reciprocal
      // hreflang with /. No other trust page claims a language alternate.
      (pathname === '/en'
        ? '<link rel="alternate" hreflang="he-IL" href="https://shlanu.com/" />' +
          '<link rel="alternate" hreflang="en" href="https://shlanu.com/en" />' +
          '<link rel="alternate" hreflang="x-default" href="https://shlanu.com/" />'
        : '') +
      `<link rel="alternate" type="text/markdown" href="${pathname}.md" /></head>` +
      `<body style="font-family:system-ui,sans-serif;max-width:820px;margin:40px auto;padding:24px;line-height:1.75;overflow-wrap:break-word">` +
      `<style>table{display:block;overflow-x:auto;max-width:100%}pre{overflow-x:auto;max-width:100%}code{overflow-wrap:anywhere}img{max-width:100%;height:auto}</style>` +
      `<main><article><h1>${page.title}</h1>${markdownToHtml(page.body)}</article></main>` +
      `<nav><p><a href="/" aria-label="דף הבית">שלנו</a> · <a href="/developers">Developers</a> · <a href="/docs">Docs</a> · ` +
      `<a href="/api">API</a> · <a href="/mcp">MCP</a> · <a href="/sdk">SDK</a> · <a href="/cli">CLI</a> · <a href="/openapi.json">OpenAPI</a> · ` +
      `<a href="/articles">מאמרים</a> · <a href="/privacy">פרטיות</a> · ` +
      `<a href="https://shlanu.com/app">פתיחת האפליקציה</a></p></nav></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': PUBLIC_PAGE_CACHE } },
  );
};

/** RFC 9728 discovery hint carried by every unauthenticated MCP 401. */
export const MCP_RESOURCE_PATHS = ['/mcp', '/v1/mcp'] as const;

export const mcpResourcePath = (pathname: string): (typeof MCP_RESOURCE_PATHS)[number] =>
  pathname === '/mcp' ? '/mcp' : '/v1/mcp';

export const resourceMetadataUrl = (pathname: string): string =>
  `https://shlanu.com/.well-known/oauth-protected-resource${mcpResourcePath(pathname)}`;

export const wwwAuthenticate = (pathname: string): string =>
  `Bearer resource_metadata="${resourceMetadataUrl(pathname)}"`;

export const wantsMcpDocsPage = (request: Request): boolean => {
  if (request.headers.get('Mcp-Session-Id') || request.headers.get('MCP-Protocol-Version')) {
    return false;
  }
  const accept = (request.headers.get('Accept') ?? '').toLowerCase();
  if (accept.includes('text/event-stream') || accept.includes('application/json')) return false;
  return accept.trim() === '' || accept.includes('*/*') || accept.includes('text/html');
};

/**
 * Unauthenticated GET/HEAD on the MCP endpoints: 401 with the
 * WWW-Authenticate resource-metadata hint (MCP itself is POST + Bearer).
 */
export const mcpUnauthorizedResponse = (pathname: string): Response =>
  Response.json(
    {
      jsonrpc: '2.0',
      id: null,
      error: {
        code: -32001,
        message:
          'Unauthorized: POST JSON-RPC to this MCP endpoint with Authorization: Bearer <personal API token>. ' +
          'Sandbox test token: Bearer shlanu_sandbox_demo (read-only demo data). Docs: https://shlanu.com/developers',
      },
      resource: `https://shlanu.com${mcpResourcePath(pathname)}`,
      resource_metadata: resourceMetadataUrl(pathname),
    },
    {
      status: 401,
      headers: {
        'WWW-Authenticate': wwwAuthenticate(pathname),
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Expose-Headers': 'WWW-Authenticate, RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset, RateLimit-Policy, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After',
      },
    },
  );

/** MCP server cards (draft server-card extension), also at <server>/server-card. */
export const SERVER_CARDS: Record<string, Record<string, unknown>> = {
  '/mcp': {
    $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    name: 'com.shlanu/mcp',
    title: 'Shlanu',
    version: '1.2.0',
    description: 'Shlanu family tools (52): tasks, calendar, shopping, budget, baby, family, notifications, profile. Personal token or OAuth auth.',
    websiteUrl: 'https://shlanu.com/developers',
    icons: [{ src: 'https://shlanu.com/logo.png', mimeType: 'image/png' }],
    remotes: [
      {
        type: 'streamable-http',
        url: 'https://shlanu.com/mcp',
        headers: [
          {
            name: 'Authorization',
            description:
              'Bearer personal API token or OAuth 2.1 access token (PKCE). Unauthenticated requests return 401 with WWW-Authenticate resource_metadata.',
            isRequired: true,
            isSecret: true,
          },
        ],
      },
    ],
  },
  '/docs-mcp': {
    $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    name: 'com.shlanu/docs',
    title: 'Shlanu Documentation',
    version: '1.1.0',
    description: 'Public Shlanu developer documentation search. No token, no family data.',
    websiteUrl: 'https://shlanu.com/developers',
    icons: [{ src: 'https://shlanu.com/logo.png', mimeType: 'image/png' }],
    remotes: [{ type: 'streamable-http', url: 'https://shlanu.com/docs-mcp' }],
  },
};

export const serverCardResponse = (pathname: string): Response | null => {
  const match = pathname.match(/^(\/mcp|\/v1\/mcp|\/docs-mcp)\/server-card$/);
  if (!match) return null;
  const card = SERVER_CARDS[match[1] === '/v1/mcp' ? '/mcp' : match[1]];
  return Response.json(card, {
    headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=3600' },
  });
};

/**
 * Canonical form of the public documentation pages has no trailing slash.
 * Scanners and link normalizers commonly probe `/developers/` or `/docs/`;
 * answer with a permanent redirect to the canonical URL instead of a 404.
 */
const CANONICAL_DOC_PATHS = new Set([
  '/developers',
  '/developers/api-versioning',
  '/docs',
  '/api',
  '/api/docs',
  '/mcp',
  '/sdk',
  '/cli',
  '/sandbox',
  '/about',
  '/contact',
  '/features',
  '/faq',
  '/en',
]);

export const canonicalDocsRedirect = (url: URL): Response | null => {
  if (!url.pathname.endsWith('/') || url.pathname === '/') return null;
  const clean = url.pathname.replace(/\/+$/, '');
  if (!CANONICAL_DOC_PATHS.has(clean)) return null;
  return new Response(null, {
    status: 301,
    headers: {
      Location: `${clean}${url.search}`,
      'Cache-Control': PUBLIC_PAGE_CACHE,
    },
  });
};

const HTTPS_HOSTS = new Set(['shlanu.com', 'www.shlanu.com']);

export const httpsRedirect = (request: Request, url: URL): Response | null => {
  if (url.protocol !== 'http:' || !HTTPS_HOSTS.has(url.hostname)) return null;
  const target = new URL(url);
  target.protocol = 'https:';
  return new Response(null, {
    status: request.method === 'GET' || request.method === 'HEAD' ? 301 : 308,
    headers: {
      Location: target.toString(),
      'Cache-Control': PUBLIC_PAGE_CACHE,
    },
  });
};

/**
 * `/api/docs` is the interactive Swagger UI, which is an empty shell without
 * JavaScript. Inject a static, no-JS summary (real links to the full static
 * documentation and the OpenAPI contract) so crawlers and agents that run no
 * JavaScript still read what the API is instead of a blank page.
 */
export const withStaticDocsFallback = (html: string): string => {
  if (html.includes('id="shlanu-static-api-docs"')) return html;
  const fallback =
    '<noscript><main id="shlanu-static-api-docs">' +
    '<h1>Shlanu API documentation</h1>' +
    '<p>Shlanu (שלנו) is a free family-management app. Its public API surface is an MCP server ' +
    '(52 family tools: tasks, calendar, shopping, budget, baby, family, notifications, profile) ' +
    'over Streamable HTTP with OAuth 2.1 consent or scoped personal API tokens, plus public ' +
    'endpoints that need no token. This page is the interactive Swagger UI and needs JavaScript; ' +
    'the full documentation is static HTML and Markdown, readable without JavaScript:</p>' +
    '<ul>' +
    '<li><a href="https://shlanu.com/developers">Developer hub and quickstart</a></li>' +
    '<li><a href="https://shlanu.com/docs">API documentation guide</a></li>' +
    '<li><a href="https://shlanu.com/api">API endpoint reference</a></li>' +
    '<li><a href="https://shlanu.com/openapi.json">OpenAPI 3.1 contract (JSON)</a></li>' +
    '<li><a href="https://shlanu.com/llms.txt">Product facts for AI agents (llms.txt)</a></li>' +
    '<li><a href="https://shlanu.com/sandbox">Public read-only sandbox</a></li>' +
    '</ul></main></noscript>';
  return html.includes('</body>')
    ? html.replace('</body>', `${fallback}</body>`)
    : `${html}${fallback}`;
};
