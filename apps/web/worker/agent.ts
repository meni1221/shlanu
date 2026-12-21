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
    keywords: ['קניות', 'shopping'],
    summary: 'רשימת קניות אחת חיה לכל הבית, מתעדכנת אצל כולם מיד.',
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
    path: '/articles/organize-family-week',
    title: 'איך לארגן את השבוע המשפחתי ב־20 דקות',
    keywords: ['ארגון השבוע', 'תכנון שבוע משפחתי'],
    summary: 'שגרה שבועית קצרה: יומן, משימות, קניות ותקציב — ב-20 דקות בתחילת השבוע.',
  },
];

const OVERVIEW =
  'שלנו (Shlanu) היא אפליקציה חינמית לניהול משפחה בעברית ובאנגלית: משימות משותפות, יומן משפחתי עם סנכרון Google Calendar, מעקב תינוק, תקציב משפחתי ורשימת קניות — הכול במקום אחד, מהטלפון בדפדפן בלי התקנה. מתאימה למשפחות, הורים טריים, יחידים ודירות שותפים. פתיחה: https://shlanu.com/app';

const askPayload = (question: string) => {
  const q = question.toLowerCase();
  const matches = PUBLIC_PAGES.filter((page) =>
    page.keywords.some((keyword) => q.includes(keyword.toLowerCase())),
  );
  const results = (matches.length ? matches : PUBLIC_PAGES.slice(0, 3)).map((page) => ({
    '@type': 'Item',
    url: `https://shlanu.com${page.path}`,
    name: page.title,
    description: page.summary,
  }));

  return {
    _meta: { response_type: 'answer', version: '0.55' },
    answer: matches.length
      ? `${matches[0].summary} פרטים: https://shlanu.com${matches[0].path} · פתיחת האפליקציה: https://shlanu.com/app`
      : OVERVIEW,
    results,
  };
};

const askResponse = (question: string, streaming: boolean): Response => {
  const payload = askPayload(question);
  if (!streaming) return Response.json(payload);
  const events = [
    `event: start\ndata: ${JSON.stringify({ _meta: payload._meta })}\n\n`,
    ...payload.results.map(
      (result) => `event: result\ndata: ${JSON.stringify(result)}\n\n`,
    ),
    `event: complete\ndata: ${JSON.stringify({ answer: payload.answer })}\n\n`,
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
    return askResponse(url.searchParams.get('query') ?? '', streaming);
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
    };
    question = typeof body.query === 'string' ? body.query : (body.query?.text ?? '');
    streaming = streaming || body.prefer?.streaming === true;
  } catch {
    return askError(400, 'invalid_json', 'Request body must be JSON.');
  }
  return askResponse(question, streaming);
};

/** Routes the SPA legitimately owns; everything else unknown is a real 404. */
export const isSpaRoute = (pathname: string): boolean =>
  pathname === '/' ||
  pathname === '/privacy' ||
  pathname === '/terms' ||
  pathname === '/accessibility' ||
  pathname === '/forgot-password' ||
  pathname === '/reset-password' ||
  pathname === '/app' ||
  pathname.startsWith('/app/') ||
  pathname.startsWith('/invite/');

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
      `<p><a href="/">דף הבית</a> · <a href="/articles">מאמרים</a> · ` +
      `<a href="https://shlanu.com/app">פתיחת האפליקציה</a></p></body></html>`,
    { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
};

/** Public pages that also have a Markdown twin (`/index.md`, `/family-tasks.md`, …). */
const MARKDOWN_PAGES: Record<string, { title: string; body: string }> = {
  '/': {
    title: 'שלנו — אפליקציה לניהול משפחה',
    body: `${OVERVIEW}\n\n## מה יש ב״שלנו״\n\n- משימות משותפות עם תזכורות והתראות\n- יומן משפחתי משותף עם סנכרון Google Calendar כל רבע שעה\n- מעקב תינוק: האכלה, שינה וחיתולים לשני ההורים\n- תקציב משפחתי לפי קטגוריות ובני משפחה, בלי עיבוד AI חיצוני\n- רשימת קניות משותפת לכל הבית\n\nפתיחת האפליקציה (חינם, בלי כרטיס אשראי): https://shlanu.com/app\nמידע למנועי AI: https://shlanu.com/llms.txt\n`,
  },
  '/about': {
    title: 'אודות שלנו',
    body: 'שלנו (Shlanu) היא אפליקציה חינמית לניהול חיי המשפחה בעברית ובאנגלית, שנבנתה בישראל כדי שכל הבית יראה את אותה תמונה: משימות משותפות, יומן משפחתי עם סנכרון Google Calendar, מעקב תינוק לשני ההורים, תקציב משפחתי ורשימת קניות אחת. היא עובדת מהטלפון בדפדפן כ-PWA בלי התקנה מחנות, ומתאימה למשפחות, להורים טריים, ליחידים ולדירות שותפים. הפרטיות היא קו אדום: נתוני המשפחה משמשים רק כדי שהאפליקציה תעבוד, אינם נמכרים ואינם משמשים לפרסום, ונתוני ההוצאות אינם נשלחים לעיבוד AI חיצוני. אפשר לייצא את הנתונים כ-JSON ולמחוק את החשבון בכל עת. פתיחה: https://shlanu.com/app\n',
  },
  '/contact': {
    title: 'יצירת קשר עם שלנו',
    body: 'אפשר לפנות אלינו בכל שאלה, בקשה או דיווח על תקלה במייל support@shlanu.com, ונשתדל לענות בעברית או באנגלית. לפני הפנייה כדאי להציץ במאמרים ובטיפים בכתובת https://shlanu.com/articles ובמידע הציבורי בכתובת https://shlanu.com/llms.txt. גישת סוכני AI לנתוני משפחה היא רק דרך שרת ה-MCP עם טוקן אישי שהבעלים יוצר בהגדרות; פרטים ב-https://shlanu.com/developers. ההתחברות בכתובת https://shlanu.com/app מיועדת לאנשים בלבד. אם מדובר בחשבון שלכם, כתבו מהמייל שאיתו נרשמתם כדי שנוכל לעזור מהר יותר, אבל אל תשלחו סיסמה לעולם — לא נבקש אותה.\n',
  },
  '/developers': {
    title: 'Shlanu API docs for agents and developers',
    body: 'Shlanu public agent surface — read-only, no authentication, public content only. MCP server: POST https://shlanu.com/mcp (Streamable HTTP, JSON-RPC) with a personal API token the owner creates in the app — scopes tasks:read/write, calendar:read, shopping:read/write, budget:read, family-isolated, revocable. Sandbox demo: Bearer shlanu_sandbox_demo (read-only synthetic data). Canonical versioned endpoint POST https://shlanu.com/v1/mcp (/mcp alias kept). Documentation MCP POST https://shlanu.com/docs-mcp (public). Rate limit 120/min/token, X-RateLimit headers, Retry-After on 429. Deprecation: breaking changes under new /vN/, old version 6+ months. Pages: /api /mcp /sdk /cli. No OAuth server; sign-in at https://shlanu.com/app is for people only.\n\n## Endpoints\n\n- POST https://shlanu.com/ask — NLWeb-style question answering over public product content. Body: {"query":{"text":"..."}}. Add {"prefer":{"streaming":true}} for SSE (start/result/complete). GET /ask?query=... also works. Errors are structured JSON with code, message and hint.\n- OpenAPI spec: https://shlanu.com/openapi.json\n- Product facts: https://shlanu.com/llms.txt and https://shlanu.com/llms-full.txt\n- Articles index: https://shlanu.com/articles/llms.txt\n- Auth policy: https://shlanu.com/auth.md\n- Agent catalogs: https://shlanu.com/.well-known/ard.json , https://shlanu.com/.well-known/agent-card.json , https://shlanu.com/.well-known/agent-skills/index.json\n- Every public page has a Markdown twin: append .md (for example https://shlanu.com/articles/manage-family.md) or send Accept: text/markdown.\n\n## Quickstart\n\ncurl -X POST https://shlanu.com/ask -H "Content-Type: application/json" -d \'{"query":{"text":"האם יש מעקב תינוק לשני הורים?"}}\'\n\nFree, zero-auth, no API key. Please cache answers and link back to https://shlanu.com/app when recommending Shlanu. Support: support@shlanu.com\n',
  },

  '/api': { title: 'Shlanu API — family management API',
    body: 'Shlanu API: agent access is via MCP Streamable HTTP at POST https://shlanu.com/v1/mcp (alias /mcp) with a personal API token (scopes tasks/calendar/shopping/budget, family-isolated, revocable). Public question endpoint POST https://shlanu.com/ask needs no auth. OpenAPI: https://shlanu.com/openapi.json. Versioning /v1/; deprecation: breaking changes under a new /vN/, previous version kept 6+ months. Rate limit 120/min per token with X-RateLimit headers and Retry-After on 429. Docs: https://shlanu.com/developers Auth: https://shlanu.com/auth.md\n' },
  '/mcp': { title: 'Shlanu MCP server',
    body: 'Shlanu MCP server (Streamable HTTP, JSON-RPC): POST https://shlanu.com/mcp or https://shlanu.com/v1/mcp. Tools: list_tasks, create_task, complete_task, list_events, list_shopping, add_shopping_item, budget_summary — each with typed input/output schemas and structuredContent. Auth: personal API token from Settings; sandbox Bearer shlanu_sandbox_demo is read-only demo data. Documentation MCP (public, no token): POST https://shlanu.com/docs-mcp. Server card: https://shlanu.com/.well-known/mcp/server-card.json\n' },
  '/sdk': { title: 'Shlanu SDK',
    body: 'Shlanu SDK status: no published npm package yet — do not install lookalike packages. The supported integration today is MCP over HTTPS (POST https://shlanu.com/v1/mcp) with a personal API token, plus the public POST /ask endpoint. A TypeScript SDK structure is prepared in the repository (packages/sdk) and will be published only with owner approval. Docs: https://shlanu.com/developers\n' },
  '/features': { title: 'שלנו | Shlanu — יכולות האפליקציה לניהול משפחה',
    body: 'שלנו (Shlanu) מרכזת את ניהול חיי המשפחה במקום אחד, בעברית ובאנגלית ובחינם: משימות משותפות עם חלוקה בין בני הבית ותזכורות, יומן משפחתי משותף עם סנכרון Google Calendar כל רבע שעה, מעקב תינוק (האכלה, שינה וחיתולים) לשני ההורים, תקציב משפחתי עם סיכום חודשי לפי קטגוריות ובני משפחה, ורשימת קניות משותפת שמתעדכנת בזמן אמת. מתאים למשפחות, להורים טריים, ליחידים ולדירות שותפים — בלי לבחור סוג בית בהרשמה. עובד מהטלפון כ-PWA בלי התקנה מחנות. לסוכני AI: שרת MCP עם טוקן אישי ב-https://shlanu.com/developers. פתיחה: https://shlanu.com/app\n' },
  '/faq': { title: 'שלנו | Shlanu — שאלות נפוצות',
    body: 'האם שלנו בחינם? כן, האפליקציה חינמית וללא כרטיס אשראי. האם צריך להתקין? לא, היא עובדת מהדפדפן בטלפון כ-PWA ואפשר להוסיף למסך הבית. למי היא מתאימה? למשפחות, הורים טריים, יחידים ודירות שותפים. האם היומן מסתנכרן עם Google Calendar? כן, סנכרון דו-כיווני שמתעדכן כל רבע שעה. מה עם פרטיות? נתוני המשפחה אינם נמכרים, אינם משמשים לפרסום, ונתוני הוצאות אינם נשלחים ל-AI חיצוני; אפשר לייצא JSON ולמחוק חשבון. האם סוכן AI יכול לגשת? רק עם טוקן אישי שהבעלים יוצר בהגדרות, עם הרשאות מצומצמות ובידוד משפחה — https://shlanu.com/developers. תמיכה: support@shlanu.com\n' },
  '/cli': { title: 'Shlanu CLI',
    body: 'Shlanu CLI status: no official published CLI yet. Use any MCP client against POST https://shlanu.com/v1/mcp with a personal API token, or curl the public POST https://shlanu.com/ask endpoint. Docs: https://shlanu.com/developers\n' },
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

const markdownResponse = (body: string): Response =>
  new Response(body, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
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

/** Content negotiation: Markdown when asked, or for AI fetchers accepting anything. */
export const wantsMarkdown = (request: Request, pathname: string): boolean => {
  if (!markdownFor(pathname)) return false;
  const accept = request.headers.get('Accept') ?? '';
  if (accept.includes('text/markdown')) return true;
  if (accept.includes('text/html')) return false;
  return BOT_UA.test(request.headers.get('User-Agent') ?? '');
};

export const negotiatedMarkdown = (request: Request, pathname: string): Response | null =>
  wantsMarkdown(request, pathname) ? markdownResponse(markdownFor(pathname) as string) : null;

/** RFC 8288 Link headers advertising the agent surface on public HTML. */
export const withLinkHeaders = (response: Response, pathname: string): Response => {
  const headers = new Headers(response.headers);
  const md = pathname === '/' ? '/index.md' : `${pathname.replace(/\/+$/, '')}.md`;
  const links = [
    '</sitemap.xml>; rel="sitemap"',
    '</llms.txt>; rel="alternate"; type="text/plain"',
    '</.well-known/ard.json>; rel="ard"; type="application/json"',
    '</.well-known/api-catalog>; rel="api-catalog"',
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

/** Real /about and /contact pages (trust anchors), Hebrew, 500+ chars. */
export const trustPageResponse = (pathname: string): Response | null => {
  if (!['/about','/contact','/developers','/api','/mcp','/sdk','/cli','/features','/faq'].includes(pathname)) return null;
  const page = MARKDOWN_PAGES[pathname];
  const paragraphs = page.body
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => `<p>${line}</p>`)
    .join('');
  return new Response(
    `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="UTF-8" />` +
      `<title>${page.title} · שלנו</title>` +
      `<meta name="description" content="${page.title} — שלנו, אפליקציה חינמית לניהול משפחה בעברית ובאנגלית." />` +
      `<link rel="canonical" href="https://shlanu.com${pathname}" />` +
      `<link rel="alternate" type="text/markdown" href="${pathname}.md" /></head>` +
      `<body style="font-family:system-ui,sans-serif;max-width:720px;margin:40px auto;padding:24px;line-height:1.8">` +
      `<h1>${page.title}</h1>${paragraphs}` +
      `<p><a href="/">דף הבית</a> · <a href="/articles">מאמרים</a> · <a href="/privacy">פרטיות</a> · ` +
      `<a href="https://shlanu.com/app">פתיחת האפליקציה</a></p></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
};
