/**
 * Writes one HTML file per public page after Vite has built the app.
 *
 * A single-page app serves the same `index.html` for every route, so the title,
 * the description and the structured data a crawler reads are always the home
 * page's — unless the server hands it something else. This script takes the
 * built home page, rewrites the head for each public route, and writes
 * `dist/<path>/index.html`. Nginx's `try_files $uri $uri/ /index.html` already
 * picks that file up, so no server change is needed.
 *
 * Titles and descriptions come from `src/seo/content.json`, the same file the
 * React pages read, so the static copy and the rendered copy cannot drift.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const webRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(webRoot, 'dist');
const content = JSON.parse(readFileSync(join(webRoot, 'src/seo/content.json'), 'utf8'));

const site = content.siteUrl.replace(/\/$/, '');

/*
 * Google Analytics 4 for the static public pages (feature landings and
 * articles). The SPA shell carries the same tag behind a public-path check
 * in index.html, so /app and sign-in/invite screens never load it.
 */
const gaTag = `<!-- Google tag (gtag.js) -->
    <script async src="https://www.googletagmanager.com/gtag/js?id=G-RP1KH9QFH8"></script>
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('config', 'G-RP1KH9QFH8');
    </script>`;
const themeInitScript = `    <script>
      (function () {
        try {
          var preference = window.localStorage.getItem('shlanu:theme');
          var dark =
            preference === 'dark' ||
            (preference !== 'light' &&
              window.matchMedia('(prefers-color-scheme: dark)').matches);
          document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
          document.documentElement.style.backgroundColor = dark ? '#12211B' : '#FAF7F0';
          var themeColor = document.querySelector('meta[name="theme-color"]');
          if (themeColor) themeColor.content = dark ? '#12211B' : '#21483C';
        } catch (error) {}
      })();
    </script>`;
const homeHtml = readFileSync(join(distDir, 'index.html'), 'utf8');

/*
 * The home page carries its FAQ twice — once as visible HTML rendered by
 * React, once as FAQPage data written by hand into `index.html`. Search
 * engines require the two to say the same thing, so a content change that
 * only touches one of them fails the build instead of shipping a mismatch.
 */
for (const item of content.faq) {
  if (!homeHtml.includes(item.question) || !homeHtml.includes(item.answer)) {
    throw new Error(
      `prerender: FAQ mismatch between src/seo/content.json and index.html: ${item.question}`
    );
  }
}

/** Text going into an attribute or a text node. */
const escapeHtml = (value) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const replaceOnce = (html, pattern, replacement, label) => {
  if (!pattern.test(html)) {
    throw new Error(`prerender: could not find ${label} in dist/index.html`);
  }
  return html.replace(pattern, replacement);
};

const setMeta = (html, key, value) => {
  const pattern = new RegExp(`(<meta\\s+(?:name|property)="${key}"[^>]*content=")[^"]*(")`);
  return replaceOnce(html, pattern, `$1${escapeHtml(value)}$2`, `meta ${key}`);
};

const pageUrl = (path) => `${site}${path === '/' ? '/' : path}`;

const structuredData = (path, title, description) => {
  const url = pageUrl(path);
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: title,
        description,
        isPartOf: { '@id': `${site}/#website` },
        inLanguage: 'he-IL',
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'שלנו', item: `${site}/` },
          { '@type': 'ListItem', position: 2, name: title, item: url },
        ],
      },
    ],
  };

  return `<script type="application/ld+json">\n${JSON.stringify(graph, null, 2)}\n    </script>`;
};

/*
 * Static body inside the mount node, so crawlers and AI agents that run no
 * JavaScript read the page's real text from the raw HTML. React replaces it
 * on mount. Copy comes from `staticBody` in src/seo/content.json.
 */
const staticBodyFor = (page) => {
  const paragraphs = (page.staticBody ?? [page.description])
    .map((text) => `        <p>${escapeHtml(text)}</p>`)
    .join('\n');
  return `<div id="root">
      <header dir="rtl" style="font-family:Heebo,system-ui,sans-serif;max-width:760px;margin:0 auto;padding:24px 24px 0;color:#26352F">
        <nav aria-label="ניווט ראשי"><a href="/">שלנו</a> · <a href="https://shlanu.com/app">פתיחת האפליקציה</a> · <a href="/pricing.md">מחיר</a></nav>
      </header>
      <main dir="rtl" style="font-family:Heebo,system-ui,sans-serif;max-width:760px;margin:0 auto;padding:24px;line-height:1.7;color:#26352F">
        <h1>${escapeHtml(page.title)}</h1>
${paragraphs}
        <p>
          <a href="/">שלנו — ניהול משפחה חכם</a> · <a href="/privacy">מדיניות פרטיות</a> ·
          <a href="/terms">תנאי שימוש</a> · <a href="/accessibility">הצהרת נגישות</a> ·
          <a href="https://shlanu.com/app">פתיחת האפליקציה</a>
        </p>
      </main>
      <footer dir="rtl" style="font-family:Heebo,system-ui,sans-serif;max-width:760px;margin:0 auto;padding:0 24px 24px;color:#26352F">
        <p>שלנו | Shlanu — ניהול משפחה חכם במקום אחד. חינם, בלי כרטיס אשראי.</p>
        <p><a href="https://saascity.io" target="_blank" rel="noopener"><img src="https://saascity.io/badges/featured-dark.svg" alt="Featured on SaaSCity" width="105" height="40" loading="lazy" /></a></p>
      </footer>
    </div>`;
};

for (const [path, page] of Object.entries(content.pages)) {
  // The home page is already the built `index.html`; only the deeper routes
  // need a copy of it.
  if (path === '/') continue;

  const fullTitle = `${page.title} · שלנו`;
  const url = pageUrl(path);

  let html = homeHtml;
  html = replaceOnce(html, /<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(fullTitle)}</title>`, 'title');
  html = setMeta(html, 'description', page.description);
  html = setMeta(html, 'og:title', fullTitle);
  html = setMeta(html, 'og:description', page.description);
  html = setMeta(html, 'og:url', url);
  html = setMeta(html, 'twitter:title', fullTitle);
  html = setMeta(html, 'twitter:description', page.description);

  html = replaceOnce(
    html,
    /<link rel="canonical" href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${url}" />`,
    'canonical'
  );
  html = replaceOnce(
    html,
    /<link rel="alternate" hreflang="he-IL" href="[^"]*"\s*\/>/,
    `<link rel="alternate" hreflang="he-IL" href="${url}" />`,
    'hreflang he-IL'
  );
  // Hebrew-only page: drop the home page's en alternate instead of
  // pointing it at this Hebrew URL.
  html = replaceOnce(
    html,
    /\s*<link rel="alternate" hreflang="en" href="[^"]*"\s*\/>/,
    '',
    'hreflang en removal'
  );
  html = replaceOnce(
    html,
    /<link rel="alternate" hreflang="x-default" href="[^"]*"\s*\/>/,
    `<link rel="alternate" hreflang="x-default" href="${url}" />`,
    'hreflang x-default'
  );
  html = setMeta(html, 'twitter:url', url);

  html = replaceOnce(
    html,
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    structuredData(path, page.title, page.description),
    'structured data'
  );
  html = replaceOnce(
    html,
    /<div id="root">[\s\S]*?<\/footer>\s*<\/div>/,
    staticBodyFor(page),
    'static body'
  );

  const directory = join(distDir, path.replace(/^\//, ''));
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, 'index.html'), html, 'utf8');

  console.log(`prerender: ${path} -> ${join(directory, 'index.html')}`);
}

/*
 * Feature landing pages: fully static, crawlable HTML generated from
 * `content.features`. They deliberately do not load the React bundle — the
 * app router would redirect unknown routes home — so a visitor (and a
 * crawler) gets real content, internal links and a call to action into
 * /app, and the application itself is untouched.
 */
const featurePage = (feature, all) => {
  const url = pageUrl(feature.path);
  const fullTitle = `${feature.title} · שלנו`;
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: fullTitle,
        description: feature.description,
        keywords: feature.keywords,
        isPartOf: { '@id': `${site}/#website` },
        about: { '@id': `${site}/#organization` },
        inLanguage: 'he-IL',
        primaryImageOfPage: `${site}/og.png`,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'שלנו', item: `${site}/` },
          { '@type': 'ListItem', position: 2, name: feature.title, item: url },
        ],
      },
      ...(feature.faq?.length
        ? [
            {
              '@type': 'FAQPage',
              '@id': `${url}#faq`,
              mainEntity: feature.faq.map((item) => ({
                '@type': 'Question',
                name: item.question,
                acceptedAnswer: { '@type': 'Answer', text: item.answer },
              })),
            },
          ]
        : []),
    ],
  };
  const others = all
    .filter((item) => item.path !== feature.path)
    .map((item) => `<li><a href="${item.path}">${escapeHtml(item.title)}</a></li>`)
    .join('\n            ');
  const sections = feature.sections
    .map(
      ([heading, body]) =>
        `<section><h2>${escapeHtml(heading)}</h2><p>${escapeHtml(body)}</p></section>`
    )
    .join('\n      ');
  const bullets = feature.bullets.map((item) => `<li>${escapeHtml(item)}</li>`).join('\n          ');
  const faq = feature.faq?.length
    ? `<h2>שאלות נפוצות</h2>\n      ${feature.faq
        .map(
          (item) =>
            `<section><h3>${escapeHtml(item.question)}</h3><p>${escapeHtml(item.answer)}</p></section>`
        )
        .join('\n      ')}`
    : '';

  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    ${gaTag}
    <title>${escapeHtml(fullTitle)}</title>
    <meta name="description" content="${escapeHtml(feature.description)}" />
    <meta name="keywords" content="${escapeHtml(feature.keywords)}" />
    <meta name="robots" content="index, follow" />
    <meta name="theme-color" content="#21483C" />
    ${themeInitScript}
    <link rel="canonical" href="${url}" />
    <link rel="alternate" hreflang="he-IL" href="${url}" />
    <link rel="alternate" hreflang="x-default" href="${url}" />
    <link rel="icon" type="image/x-icon" sizes="32x32 64x64 192x192" href="/favicon.ico" />
    <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="שלנו" />
    <meta property="og:locale" content="he_IL" />
    <meta property="og:title" content="${escapeHtml(fullTitle)}" />
    <meta property="og:description" content="${escapeHtml(feature.description)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${site}/og.png" />
    <meta property="og:image:alt" content="שלנו — אפליקציה לניהול חיי המשפחה" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(fullTitle)}" />
    <meta name="twitter:description" content="${escapeHtml(feature.description)}" />
    <meta name="twitter:image" content="${site}/og.png" />
    <script type="application/ld+json">
${JSON.stringify(graph, null, 2)}
    </script>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;600;800&display=swap" rel="stylesheet" />
    <style>
      body{margin:0;font-family:Heebo,system-ui,sans-serif;background:#FAF7F0;color:#26352F;line-height:1.7}
      header,main,footer{max-width:760px;margin:0 auto;padding:20px}
      header a{color:#21483C;font-weight:800;text-decoration:none;font-size:22px}
      h1{font-size:34px;line-height:1.25;color:#21483C}
      h2{font-size:22px;color:#21483C;margin-top:32px}
      .cta{display:inline-block;background:#21483C;color:#fff;padding:14px 28px;border-radius:12px;text-decoration:none;font-weight:700;margin:16px 0}
      ul{padding-inline-start:22px}
      footer{border-top:1px solid #ddd;font-size:14px}
      footer a{color:#21483C}
      [data-theme='dark'] body{background:#12211B;color:#F2EFE6}
      [data-theme='dark'] header a,[data-theme='dark'] h1,[data-theme='dark'] h2,[data-theme='dark'] h3,[data-theme='dark'] main a,[data-theme='dark'] footer a{color:#8FD0AC}
      [data-theme='dark'] .cta{background:#2E6B52;color:#fff}
      [data-theme='dark'] footer{border-top-color:#364C40}
    </style>
  </head>
  <body>
    <header><a href="/">שלנו</a></header>
    <main>
      <h1>${escapeHtml(feature.heading)}</h1>
      <p>${escapeHtml(feature.intro)}</p>
      <a class="cta" href="/app">להתחיל בחינם</a>
      <ul>
          ${bullets}
      </ul>
      ${sections}
      ${faq}
      <h2>עוד ב״שלנו״</h2>
      <ul>
            ${others}
            <li><a href="/articles">מאמרים על ניהול משפחה ובית</a></li>
      </ul>
      <a class="cta" href="/app">פתיחת האפליקציה</a>
    </main>
    <footer>
      <p>שלנו — כל מה שהמשפחה צריכה, במקום אחד.</p>
      <nav>
        <a href="/">שלנו — ניהול משפחה חכם</a> · <a href="/privacy">מדיניות פרטיות</a> ·
        <a href="/terms">תנאי שימוש</a> · <a href="/accessibility">הצהרת נגישות</a>
      </nav>
      <p><a href="https://saascity.io" target="_blank" rel="noopener"><img src="https://saascity.io/badges/featured-dark.svg" alt="Featured on SaaSCity" width="105" height="40" loading="lazy" /></a></p>
    </footer>
  </body>
</html>
`;
};

for (const feature of content.features ?? []) {
  const directory = join(distDir, feature.path.replace(/^\//, ''));
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, 'index.html'), featurePage(feature, content.features), 'utf8');
  console.log(`prerender: ${feature.path} -> ${join(directory, 'index.html')}`);
}

/*
 * Articles: the five SEO guides in `docs/seo/articles/` (repo root), published
 * 2026-12-21 with the owner's approval. A file with `draft: true` in its
 * frontmatter is skipped, so a future guide can land as a draft again.
 * Rendered as fully static HTML like the feature pages, under
 * /articles/<slug>, with an /articles index.
 */
import { existsSync, readdirSync } from 'node:fs';

const articlesDir = join(webRoot, '..', '..', 'docs', 'seo', 'articles');

const parseArticle = (file) => {
  const raw = readFileSync(join(articlesDir, file), 'utf8');
  const match = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error(`prerender: article ${file} has no frontmatter`);
  const meta = {};
  for (const line of match[1].split('\n')) {
    const pair = line.match(/^(\w+):\s*"?([^"]*)"?$/);
    if (pair) meta[pair[1]] = pair[2];
  }
  if (meta.draft === 'true') return null;
  for (const key of ['title', 'description', 'slug']) {
    if (!meta[key]) throw new Error(`prerender: article ${file} is missing ${key}`);
  }
  return { ...meta, path: `/articles/${meta.slug}`, body: match[2] };
};

const inline = (text) =>
  escapeHtml(text).replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    (_, label, href) => `<a href="${href}">${label}</a>`
  );

const articleBody = (body) =>
  body
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      if (block.startsWith('# ')) return '';
      if (block.startsWith('### ')) return `<h3>${inline(block.slice(4))}</h3>`;
      if (block.startsWith('## ')) return `<h2>${inline(block.slice(3))}</h2>`;
      return `<p>${inline(block.replace(/\n/g, ' '))}</p>`;
    })
    .join('\n      ');

const articleShell = ({ title, description, keywords, path, ogType, graph, main }) => {
  const url = pageUrl(path);
  const fullTitle = `${title} · שלנו`;
  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    ${gaTag}
    <title>${escapeHtml(fullTitle)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
${keywords ? `    <meta name="keywords" content="${escapeHtml(keywords)}" />\n` : ''}    <meta name="robots" content="index, follow" />
    <meta name="theme-color" content="#21483C" />
    ${themeInitScript}
    <link rel="canonical" href="${url}" />
    <link rel="alternate" hreflang="he-IL" href="${url}" />
    <link rel="alternate" hreflang="x-default" href="${url}" />
    <link rel="icon" type="image/x-icon" sizes="32x32 64x64 192x192" href="/favicon.ico" />
    <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
    <meta property="og:type" content="${ogType}" />
    <meta property="og:site_name" content="שלנו" />
    <meta property="og:locale" content="he_IL" />
    <meta property="og:title" content="${escapeHtml(fullTitle)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${site}/og.png" />
    <meta property="og:image:alt" content="שלנו — אפליקציה לניהול חיי המשפחה" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(fullTitle)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${site}/og.png" />
    <script type="application/ld+json">
${JSON.stringify(graph, null, 2)}
    </script>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;600;800&display=swap" rel="stylesheet" />
    <style>
      body{margin:0;font-family:Heebo,system-ui,sans-serif;background:#FAF7F0;color:#26352F;line-height:1.7}
      header,main,footer{max-width:760px;margin:0 auto;padding:20px}
      header a{color:#21483C;font-weight:800;text-decoration:none;font-size:22px}
      h1{font-size:34px;line-height:1.25;color:#21483C}
      h2{font-size:22px;color:#21483C;margin-top:32px}
      h3{font-size:18px;color:#21483C;margin-top:24px}
      main a{color:#21483C}
      .cta{display:inline-block;background:#21483C;color:#fff;padding:14px 28px;border-radius:12px;text-decoration:none;font-weight:700;margin:16px 0}
      ul{padding-inline-start:22px}
      footer{border-top:1px solid #ddd;font-size:14px}
      footer a{color:#21483C}
      [data-theme='dark'] body{background:#12211B;color:#F2EFE6}
      [data-theme='dark'] header a,[data-theme='dark'] h1,[data-theme='dark'] h2,[data-theme='dark'] h3,[data-theme='dark'] main a,[data-theme='dark'] footer a{color:#8FD0AC}
      [data-theme='dark'] .cta{background:#2E6B52;color:#fff}
      [data-theme='dark'] footer{border-top-color:#364C40}
    </style>
  </head>
  <body>
    <header><a href="/">שלנו</a></header>
    <main>
${main}
    </main>
    <footer>
      <p>שלנו — כל מה שהמשפחה צריכה, במקום אחד.</p>
      <nav>
        <a href="/">שלנו — ניהול משפחה חכם</a> · <a href="/articles">מאמרים</a> ·
        <a href="/privacy">מדיניות פרטיות</a> · <a href="/terms">תנאי שימוש</a> ·
        <a href="/accessibility">הצהרת נגישות</a>
      </nav>
      <p><a href="https://saascity.io" target="_blank" rel="noopener"><img src="https://saascity.io/badges/featured-dark.svg" alt="Featured on SaaSCity" width="105" height="40" loading="lazy" /></a></p>
    </footer>
  </body>
</html>
`;
};

const breadcrumb = (items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name,
    item,
  })),
});

if (existsSync(articlesDir)) {
  const articles = readdirSync(articlesDir)
    .filter((file) => file.endsWith('.md'))
    .map(parseArticle)
    .filter(Boolean)
    .sort((a, b) => a.slug.localeCompare(b.slug));

  for (const article of articles) {
    const url = pageUrl(article.path);
    const others = articles
      .filter((item) => item.path !== article.path)
      .map((item) => `<li><a href="${item.path}">${escapeHtml(item.title)}</a></li>`)
      .join('\n            ');
    const features = (content.features ?? [])
      .map((item) => `<li><a href="${item.path}">${escapeHtml(item.title)}</a></li>`)
      .join('\n            ');
    const graph = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Article',
          '@id': `${url}#article`,
          url,
          headline: article.title,
          description: article.description,
          ...(article.keywords ? { keywords: article.keywords } : {}),
          inLanguage: 'he-IL',
          ...(article.published ? { datePublished: article.published } : {}),
          author: { '@id': `${site}/#organization` },
          publisher: { '@id': `${site}/#organization` },
          mainEntityOfPage: { '@id': `${url}#webpage` },
          image: `${site}/og.png`,
        },
        breadcrumb([
          ['שלנו', `${site}/`],
          ['מאמרים', `${site}/articles`],
          [article.title, url],
        ]),
      ],
    };
    const main = `      <h1>${escapeHtml(article.title)}</h1>
      ${articleBody(article.body)}
      <a class="cta" href="/app">להתחיל בחינם ב״שלנו״</a>
      <h2>עוד מאמרים</h2>
      <ul>
            ${others}
      </ul>
      <h2>עוד ב״שלנו״</h2>
      <ul>
            ${features}
      </ul>`;
    const directory = join(distDir, article.path.replace(/^\//, ''));
    mkdirSync(directory, { recursive: true });
    writeFileSync(
      join(directory, 'index.html'),
      articleShell({ ...article, ogType: 'article', graph, main }),
      'utf8'
    );
    console.log(`prerender: ${article.path} -> ${join(directory, 'index.html')}`);
  }

  const indexTitle = 'מאמרים על ניהול משפחה ובית';
  const indexDescription =
    'מדריכים מעשיים לניהול משפחה: יומן משפחתי משותף, חלוקת מטלות בית, עומס מנטלי וארגון השבוע המשפחתי.';
  const indexKeywords =
    'ניהול משפחה, משפחה חכמה, יומן משפחתי משותף, חלוקת מטלות בית, עומס מנטלי, שלנו';
  const items = articles
    .map(
      (item) =>
        `<li><a href="${item.path}">${escapeHtml(item.title)}</a><p>${escapeHtml(item.description)}</p></li>`
    )
    .join('\n            ');
  const indexGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${site}/articles#webpage`,
        url: `${site}/articles`,
        name: indexTitle,
        description: indexDescription,
        keywords: indexKeywords,
        isPartOf: { '@id': `${site}/#website` },
        inLanguage: 'he-IL',
      },
      breadcrumb([
        ['שלנו', `${site}/`],
        ['מאמרים', `${site}/articles`],
      ]),
    ],
  };
  const indexMain = `      <h1>${indexTitle}</h1>
      <p>${indexDescription}</p>
      <ul>
            ${items}
      </ul>
      <a class="cta" href="/app">להתחיל בחינם ב״שלנו״</a>`;
  mkdirSync(join(distDir, 'articles'), { recursive: true });
  writeFileSync(
    join(distDir, 'articles', 'index.html'),
    articleShell({
      title: indexTitle,
      description: indexDescription,
      keywords: indexKeywords,
      path: '/articles',
      ogType: 'website',
      graph: indexGraph,
      main: indexMain,
    }),
    'utf8'
  );
  console.log(`prerender: /articles -> ${join(distDir, 'articles', 'index.html')}`);
}
