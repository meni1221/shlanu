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
];

const OVERVIEW =
  'שלנו (Shlanu) היא אפליקציה חינמית לניהול משפחה בעברית ובאנגלית: משימות משותפות, יומן משפחתי עם סנכרון Google Calendar, מעקב תינוק, תקציב משפחתי ורשימת קניות — הכול במקום אחד, מהטלפון בדפדפן בלי התקנה. מתאימה למשפחות, הורים טריים, יחידים ודירות שותפים. פתיחה: https://shlanu.com/app';

const askResponse = (question: string): Response => {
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

  return Response.json({
    _meta: { response_type: 'answer', version: '0.55' },
    answer: matches.length
      ? `${matches[0].summary} פרטים: https://shlanu.com${matches[0].path} · פתיחת האפליקציה: https://shlanu.com/app`
      : OVERVIEW,
    results,
  });
};

/** NLWeb-style `/ask`: POST {query:{text}} or GET ?query=... Public content only. */
export const handleAsk = async (request: Request, url: URL): Promise<Response> => {
  if (request.method === 'GET') {
    const question = url.searchParams.get('query') ?? '';
    return askResponse(question);
  }
  if (request.method !== 'POST') {
    return Response.json(
      { _meta: { response_type: 'failure', version: '0.55' }, error: 'method_not_allowed' },
      { status: 405 },
    );
  }
  let question: string;
  try {
    const body = (await request.json()) as { query?: { text?: string } | string };
    question = typeof body.query === 'string' ? body.query : (body.query?.text ?? '');
  } catch {
    return Response.json(
      { _meta: { response_type: 'failure', version: '0.55' }, error: 'invalid_json' },
      { status: 400 },
    );
  }
  return askResponse(question);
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
  const wantsMarkdown = (request.headers.get('Accept') ?? '').includes('text/markdown');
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
