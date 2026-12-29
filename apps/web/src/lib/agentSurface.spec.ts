import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  apiCatalogResponse,
  canonicalDocsRedirect,
  handleAsk,
  handleMarkdownTwin,
  markdownFor,
  mcpUnauthorizedResponse,
  serverCardResponse,
  negotiatedRepresentation,
  notFoundResponse,
  trustPageResponse,
  wantsMarkdown,
  withLinkHeaders,
  withStaticDocsFallback,
} from '../../worker/agent';

describe('markdown twins and negotiation', () => {
  it('serves /index.md and page twins as markdown', async () => {
    const home = handleMarkdownTwin('/index.md');
    expect(home?.headers.get('Content-Type')).toContain('text/markdown');
    expect(await home?.text()).toMatch(/^# /);
    expect(handleMarkdownTwin('/family-tasks.md')).not.toBeNull();
    expect(handleMarkdownTwin('/nope.md')).toBeNull();
    expect(handleMarkdownTwin('/auth.md')).toBeNull();
  });

  it('negotiates markdown by Accept and bot UA, HTML wins when asked', () => {
    const md = new Request('https://shlanu.com/', { headers: { Accept: 'text/markdown' } });
    expect(wantsMarkdown(md, '/')).toBe(true);
    const bot = new Request('https://shlanu.com/', {
      headers: { Accept: '*/*', 'User-Agent': 'Claude-User/1.0' },
    });
    expect(wantsMarkdown(bot, '/')).toBe(true);
    const html = new Request('https://shlanu.com/', {
      headers: { Accept: 'text/html', 'User-Agent': 'Claude-User/1.0' },
    });
    expect(wantsMarkdown(html, '/')).toBe(false);
    expect(negotiatedRepresentation(html, '/')).toBeNull();
    expect(markdownFor('/app')).toBeNull();
  });

  it('negotiates JSON and plain text on public pages, honoring order and q-values', async () => {
    const json = negotiatedRepresentation(
      new Request('https://shlanu.com/', { headers: { Accept: 'application/json' } }),
      '/',
    );
    expect(json?.headers.get('Content-Type')).toContain('application/json');
    expect(json?.headers.get('Vary')).toContain('Accept');
    const body = JSON.parse((await json?.text()) ?? '{}');
    expect(body.error).toBeUndefined();
    expect(body.name).toBe('Shlanu');
    expect(body.url).toBe('https://shlanu.com/');
    expect(body.markdown).toContain('משפחה חכמה');
    expect(body.links.skill).toBe('https://shlanu.com/skill.md');

    const plain = negotiatedRepresentation(
      new Request('https://shlanu.com/', { headers: { Accept: 'text/plain' } }),
      '/',
    );
    expect(plain?.headers.get('Content-Type')).toContain('text/plain');
    const plainBody = (await plain?.text()) ?? '';
    expect(plainBody.length).toBeGreaterThan(20);
    expect(plainBody.startsWith('#')).toBe(false);

    const htmlFirst = negotiatedRepresentation(
      new Request('https://shlanu.com/', {
        headers: { Accept: 'text/html, text/markdown' },
      }),
      '/',
    );
    expect(htmlFirst).toBeNull();

    const markdownFirst = negotiatedRepresentation(
      new Request('https://shlanu.com/', {
        headers: { Accept: 'text/markdown, text/html' },
      }),
      '/',
    );
    expect(markdownFirst?.headers.get('Content-Type')).toContain('text/markdown');

    const lowQualityMarkdown = negotiatedRepresentation(
      new Request('https://shlanu.com/', {
        headers: { Accept: 'text/markdown;q=0.5, text/html;q=1.0' },
      }),
      '/',
    );
    expect(lowQualityMarkdown).toBeNull();

    const appJson = negotiatedRepresentation(
      new Request('https://shlanu.com/app', { headers: { Accept: 'application/json' } }),
      '/app',
    );
    expect(appJson).toBeNull();
  });
});

describe('link headers, api catalog, trust pages', () => {
  it('adds RFC 8288 Link headers', () => {
    const res = withLinkHeaders(new Response('<html></html>'), '/');
    const link = res.headers.get('Link') ?? '';
    expect(link).toContain('rel="sitemap"');
    expect(link).toContain('</index.md>; rel="alternate"; type="text/markdown"');
    expect(link).toContain('rel="api-catalog"');
    expect(link).toContain('</developers/api-versioning>; rel="deprecation"');
    expect(link).toContain('</developers>; rel="service-doc"; type="text/html"');
    expect(link).toContain('</docs>; rel="service-doc"; type="text/html"');
    expect(link).toContain('</api>; rel="service-doc"; type="text/html"');
    expect(link).toContain('</openapi.json>; rel="service-desc"');
  });

  it('docs pages and markdown twins revalidate instead of going stale', () => {
    for (const path of ['/developers', '/docs', '/api']) {
      expect(trustPageResponse(path)?.headers.get('Cache-Control')).toBe(
        'public, max-age=0, must-revalidate',
      );
      expect(handleMarkdownTwin(`${path}.md`)?.headers.get('Cache-Control')).toBe(
        'public, max-age=0, must-revalidate',
      );
    }
  });

  it('trailing-slash docs URLs redirect to the canonical page, not 404', () => {
    for (const path of ['/developers', '/docs', '/api', '/api/docs']) {
      const res = canonicalDocsRedirect(new URL(`https://shlanu.com${path}/`));
      expect(res?.status).toBe(301);
      expect(res?.headers.get('Location')).toBe(path);
    }
    expect(canonicalDocsRedirect(new URL('https://shlanu.com/developers'))).toBeNull();
    expect(canonicalDocsRedirect(new URL('https://shlanu.com/'))).toBeNull();
    expect(canonicalDocsRedirect(new URL('https://shlanu.com/nope/'))).toBeNull();
  });

  it('homepage static HTML links the API docs from the main content', () => {
    const home = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    const main = home.slice(home.indexOf('<main'), home.indexOf('</main>'));
    for (const href of ['/developers', '/docs', '/api', '/openapi.json']) {
      expect(main).toContain(`href="${href}"`);
    }
    expect(main).toContain('API ותיעוד');
  });

  it('swagger shell gains a static no-JS docs summary exactly once', () => {
    const shell = '<html><head><title>Shlanu API</title></head><body><div id="swagger-ui"></div></body></html>';
    const once = withStaticDocsFallback(shell);
    expect(once).toContain('<noscript>');
    expect(once).toContain('https://shlanu.com/developers');
    expect(once).toContain('https://shlanu.com/docs');
    expect(once).toContain('https://shlanu.com/api');
    expect(once).toContain('https://shlanu.com/openapi.json');
    expect(withStaticDocsFallback(once)).toBe(once);
  });

  it('api catalog lists only public endpoints', async () => {
    const res = apiCatalogResponse();
    expect(res.headers.get('Content-Type')).toContain('application/linkset+json');
    const body = (await res.json()) as { linkset: Array<{ anchor: string }> };
    expect(body.linkset.map((item) => item.anchor)).toEqual([
      'https://shlanu.com/ask',
      'https://shlanu.com/llms.txt',
    ]);
  });

  it('about/contact are real pages over 500 chars', async () => {
    for (const path of ['/about', '/contact']) {
      const res = trustPageResponse(path);
      expect(res).not.toBeNull();
      expect((await res?.text())?.length).toBeGreaterThan(500);
    }
    expect(trustPageResponse('/nope')).toBeNull();
  });
});

describe('/ask streaming and errors', () => {
  it('streams SSE events when prefer.streaming is set', async () => {
    const req = new Request('https://shlanu.com/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: { text: 'יומן משפחתי' }, prefer: { streaming: true } }),
    });
    const res = await handleAsk(req, new URL(req.url));
    expect(res.headers.get('Content-Type')).toContain('text/event-stream');
    const body = await res.text();
    expect(body).toContain('event: start');
    expect(body).toContain('event: result');
    expect(body).toContain('event: complete');
  });

  it('returns structured JSON errors', async () => {
    const req = new Request('https://shlanu.com/ask', { method: 'DELETE' });
    const res = await handleAsk(req, new URL(req.url));
    expect(res.status).toBe(405);
    const body = (await res.json()) as { error: { code: string; hint: string } };
    expect(body.error.code).toBe('method_not_allowed');
    expect(body.error.hint.length).toBeGreaterThan(0);
  });
});

describe('round 3: articles twins, developers, openapi, skills index', () => {
  it('serves markdown twins for article pages', () => {
    expect(handleMarkdownTwin('/articles/divide-household-tasks.md')).not.toBeNull();
    expect(handleMarkdownTwin('/articles/shared-family-calendar.md')).not.toBeNull();
    expect(handleMarkdownTwin('/developers.md')).not.toBeNull();
  });

  it('developers page documents only the public /ask surface', async () => {
    const res = trustPageResponse('/developers');
    const body = (await res?.text()) ?? '';
    expect(body).toContain('Shlanu for developers');
    expect(body).toContain('personal API token');
  });

  it('api catalog has item entries to the openapi spec', async () => {
    const body = (await apiCatalogResponse().json()) as {
      linkset: Array<{ item?: Array<{ href: string }> }>;
    };
    expect(body.linkset[0].item?.map((i) => i.href)).toContain('https://shlanu.com/openapi.json');
  });

  it('404 is structured JSON when asked', async () => {
    const req = new Request('https://shlanu.com/nope', { headers: { Accept: 'application/json' } });
    const res = notFoundResponse(req, '/nope');
    expect(res.status).toBe(404);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe('not_found');
  });

  it('openapi spec describes /ask and MCP endpoints with operationIds', () => {
    const spec = JSON.parse(
      readFileSync(new URL('../../public/openapi.json', import.meta.url), 'utf8'),
    ) as { paths: Record<string, Record<string, { operationId?: string }>> };
    expect(Object.keys(spec.paths)).toEqual(['/ask', '/v1/mcp', '/docs-mcp', '/api/v1/settings/export/jobs', '/api/v1/jobs/{id}', '/api/v1/jobs/{id}/result', '/.well-known/http-message-signatures-directory']);
    expect(spec.paths['/v1/mcp'].post.operationId).toBe('mcpCall');
    expect(spec.paths['/ask'].post.operationId).toBe('askShlanu');
    for (const operations of Object.values(spec.paths)) {
      for (const operation of Object.values(operations)) {
        expect(operation.operationId).toBeTruthy();
      }
    }
  });

  it('pricing.md states the real free plan', () => {
    const pricing = readFileSync(new URL('../../public/pricing.md', import.meta.url), 'utf8');
    expect(pricing).toContain('Free');
    expect(pricing).toContain('No credit card');
    expect(pricing).toContain('https://shlanu.com/app');
  });

  it('agent-skills index is v0.2.0 with matching digests', () => {
    const index = JSON.parse(
      readFileSync(new URL('../../public/.well-known/agent-skills/index.json', import.meta.url), 'utf8'),
    ) as { $schema: string; skills: Array<{ name: string; type: string; url: string; digest: string }> };
    expect(index.$schema).toContain('0.2.0');
    for (const skill of index.skills) {
      expect(skill.type).toBe('skill-md');
      const raw = readFileSync(
        new URL(`../../public/.well-known/agent-skills/${skill.name}/SKILL.md`, import.meta.url),
      );
      expect(skill.digest).toBe(`sha256:${createHash('sha256').update(raw).digest('hex')}`);
    }
  });
});

describe('orank 80/90: rich docs, 401 hint, server cards, pagination, brand', () => {
  it('/developers, /docs and /api are full docs (auth, endpoints, examples, sandbox)', async () => {
    for (const path of ['/developers', '/docs', '/api']) {
      const res = trustPageResponse(path);
      const body = (await res?.text()) ?? '';
      expect(body.length).toBeGreaterThan(6000);
      for (const needle of ['Authentication', 'Endpoints', 'Examples', 'Sandbox', 'shlanu_sandbox_demo',
        'WWW-Authenticate', 'nextCursor', 'hasMore', 'list_tasks', 'curl', '<table>', '<pre><code>'])
        expect(body).toContain(needle);
      expect(body).toContain('lang="en"');
    }
    expect(markdownFor('/docs')).toContain('## Authentication');
    expect(markdownFor('/mcp')?.length).toBeGreaterThan(6000);
    expect(markdownFor('/mcp')).toContain('shlanu_sandbox_demo');
    const mcpPage = await trustPageResponse('/mcp')?.text();
    expect(mcpPage).toContain('<title>Shlanu MCP server · שלנו</title>');
    expect(mcpPage?.length).toBeGreaterThan(6000);
    for (const path of ['/sdk', '/cli']) {
      const body = (await trustPageResponse(path)?.text()) ?? '';
      expect(body.length).toBeGreaterThan(2500);
      expect(body).toContain('shlanu-mcp');
      expect(body).toContain('Authentication');
    }
  });

  it('/developers/api-versioning publishes the deprecation policy', async () => {
    const res = trustPageResponse('/developers/api-versioning');
    const body = (await res?.text()) ?? '';
    for (const needle of ['versioning', 'Deprecation', 'Sunset', '6 months', '/v1/mcp'])
      expect(body).toContain(needle);
    expect(markdownFor('/developers/api-versioning')).toContain('## Deprecation and sunset timeline');
  });

  it('unauthenticated MCP GET is 401 with the per-path resource-metadata hint', async () => {
    for (const path of ['/mcp', '/v1/mcp']) {
      const res = mcpUnauthorizedResponse(path);
      expect(res.status).toBe(401);
      expect(res.headers.get('WWW-Authenticate')).toBe(
        `Bearer resource_metadata="https://shlanu.com/.well-known/oauth-protected-resource${path}"`,
      );
      const body = (await res.json()) as { resource: string; resource_metadata: string };
      expect(body.resource).toBe(`https://shlanu.com${path}`);
      expect(body.resource_metadata).toBe(
        `https://shlanu.com/.well-known/oauth-protected-resource${path}`,
      );
    }
  });

  it('server cards at <server>/server-card with exact remotes and short description', async () => {
    const docs = serverCardResponse('/docs-mcp/server-card');
    const card = (await docs?.json()) as {
      $schema: string; description: string; remotes: Array<{ url: string }>;
    };
    expect(card.$schema).toBe('https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json');
    expect(card.remotes[0].url).toBe('https://shlanu.com/docs-mcp');
    expect(card.description.length).toBeLessThanOrEqual(100);
    const main = (await serverCardResponse('/mcp/server-card')?.json()) as { remotes: Array<{ url: string }> };
    expect(main.remotes[0].url).toBe('https://shlanu.com/mcp');
    expect(serverCardResponse('/nope/server-card')).toBeNull();
  });

  it('/ask paginates results with cursor/limit/nextCursor/hasMore', async () => {
    const req = new Request('https://shlanu.com/ask?query=family&limit=1');
    const body = (await (await handleAsk(req, new URL(req.url))).json()) as {
      results: unknown[]; nextCursor: string | null; hasMore: boolean;
    };
    expect(body.results).toHaveLength(1);
    expect(body.hasMore).toBe(true);
    expect(body.nextCursor).toBeTruthy();
    const req2 = new Request(`https://shlanu.com/ask?query=family&limit=50&cursor=${body.nextCursor}`);
    const body2 = (await (await handleAsk(req2, new URL(req2.url))).json()) as {
      nextCursor: string | null; hasMore: boolean;
    };
    expect(body2.hasMore).toBe(false);
    expect(body2.nextCursor).toBeNull();
    const bad = new Request('https://shlanu.com/ask?cursor=!!!');
    expect((await handleAsk(bad, new URL(bad.url))).status).toBe(400);
  });

  it('openapi defines cursor/limit parameters and nextCursor/hasMore schemas', () => {
    const spec = JSON.parse(
      readFileSync(new URL('../../public/openapi.json', import.meta.url), 'utf8'),
    ) as {
      components: {
        parameters: Record<string, { name: string }>;
        schemas: Record<string, { properties?: Record<string, unknown>; required?: string[] }>;
      };
      paths: Record<string, Record<string, { parameters?: Array<{ $ref?: string }> }>>;
    };
    expect(spec.components.parameters.Cursor.name).toBe('cursor');
    expect(spec.components.parameters.Limit.name).toBe('limit');
    const paginated = spec.components.schemas.PaginatedItems;
    expect(paginated.required).toEqual(['items', 'nextCursor', 'hasMore']);
    expect(Object.keys(spec.components.schemas.CursorPaginationParams.properties ?? {}))
      .toEqual(['cursor', 'limit']);
    const refs = (spec.paths['/ask'].get.parameters ?? []).map((p) => p.$ref);
    expect(refs).toContain('#/components/parameters/Cursor');
    expect(refs).toContain('#/components/parameters/Limit');
    expect(spec.paths['/v1/mcp'].get).toBeTruthy();
  });

  it('brand line is exact on the home markdown twin', () => {
    expect(markdownFor('/')).toContain('# שלנו | Shlanu — ניהול משפחה חכם במקום אחד');
    expect(markdownFor('/')).toContain('משפחה חכמה');
  });

  it('home markdown twin links the public API docs with a real example', () => {
    const home = markdownFor('/') ?? '';
    expect(home).toContain('[Developer hub](https://shlanu.com/developers)');
    expect(home).toContain('[API documentation](https://shlanu.com/docs)');
    expect(home).toContain('[API overview](https://shlanu.com/api)');
    expect(home).toContain('curl -X POST https://shlanu.com/v1/mcp');
    expect(home).toContain('Authorization: Bearer shlanu_sandbox_demo');
    expect(home).toContain('"name":"list_tasks"');
  });
});

describe('discoverability truthfulness (2026-12-22)', () => {
  it('/en carries reciprocal hreflang with the Hebrew home page', async () => {
    const body = (await trustPageResponse('/en')?.text()) ?? '';
    expect(body).toContain('<link rel="alternate" hreflang="he-IL" href="https://shlanu.com/" />');
    expect(body).toContain('<link rel="alternate" hreflang="en" href="https://shlanu.com/en" />');
    expect(body).toContain('OAuth 2.1');
    const mcp = (await trustPageResponse('/mcp')?.text()) ?? '';
    expect(mcp).not.toContain('hreflang=');
  });

  it('home hreflang points en at /en and sameAs includes Instagram', () => {
    const index = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    expect(index).toContain('<link rel="alternate" hreflang="en" href="https://shlanu.com/en" />');
    expect(index).toContain('https://www.instagram.com/shlanu.il/');
    expect(index).toContain('https://www.producthunt.com/products/shlanu');
    expect(index).toContain('"alternateName": ["shlanu", "שלנו", "Shlanu"]');
    expect(index).toContain('https://www.reddit.com/user/shlanu/');
    expect(index).toContain('https://ainave.com/products/shlanu');
    expect(index).toContain('https://techloghub.com/products/shlanu');
    expect(index).toContain('https://www.directree.io/tool/-42');
    expect(index).not.toContain('קוד פתוח');
  });

  it('developer pages carry unique search descriptions, not one template', async () => {
    const paths = ['/developers', '/docs', '/api', '/mcp', '/sdk', '/cli', '/sandbox', '/en'];
    const descriptions = await Promise.all(
      paths.map(async (path) => {
        const body = (await trustPageResponse(path)?.text()) ?? '';
        return body.match(/<meta name="description" content="([^"]*)" \/>/)?.[1] ?? '';
      }),
    );
    expect(descriptions.every(Boolean)).toBe(true);
    expect(new Set(descriptions).size).toBe(paths.length);
    expect(descriptions[1]).toContain('Shlanu API documentation');
    expect(descriptions[3]).toContain('MCP server');
    expect(descriptions[7]).not.toContain('authentication, endpoints');
  });

  it('/developers, /docs and /api carry unique content, not shared blocks', async () => {
    const bodies = ['/developers', '/docs', '/api'].map((path) => markdownFor(path) ?? '');
    const [developers, docs, api] = bodies;
    expect(developers).toContain('## Quickstart: first call in two minutes');
    expect(docs).toContain('## Concepts: one family, one token, typed tools');
    expect(api).toContain('## Request and response shapes');
    for (const body of bodies) expect(body).toContain('Authentication');
    const lines = bodies.map(
      (body) => new Set(body.split('\n').map((line) => line.trim()).filter((line) => line.length > 40)),
    );
    for (let i = 0; i < lines.length; i++)
      for (let j = i + 1; j < lines.length; j++) {
        const shared = [...lines[i]].filter((line) => lines[j].has(line)).length;
        const overlap = shared / Math.min(lines[i].size, lines[j].size);
        expect(overlap).toBeLessThan(0.35);
      }
    const docsHtml = (await trustPageResponse('/docs')?.text()) ?? '';
    expect(docsHtml).toContain('<main><article>');
    expect(docsHtml).toContain('table{display:block;overflow-x:auto');
  });

  it('openapi responses carry inline schemas, not response $refs', () => {
    const spec = JSON.parse(
      readFileSync(new URL('../../public/openapi.json', import.meta.url), 'utf8'),
    ) as { paths: Record<string, Record<string, { responses: Record<string, Record<string, unknown>> }>> };
    for (const item of Object.values(spec.paths))
      for (const op of Object.values(item))
        for (const response of Object.values(op.responses)) {
          expect(response.$ref).toBeUndefined();
          expect(response.content).toBeDefined();
        }
  });

  it('openapi documents 401 on every secured operation', () => {
    const spec = JSON.parse(
      readFileSync(new URL('../../public/openapi.json', import.meta.url), 'utf8'),
    ) as {
      paths: Record<
        string,
        Record<string, { security?: unknown[]; responses: Record<string, unknown> }>
      >;
    };
    for (const item of Object.values(spec.paths))
      for (const op of Object.values(item))
        if (op.security?.length) expect(op.responses['401']).toBeDefined();
  });

  it('openapi response schemas match what the endpoints really return', () => {
    const spec = JSON.parse(
      readFileSync(new URL('../../public/openapi.json', import.meta.url), 'utf8'),
    ) as {
      components: {
        schemas: Record<
          string,
          { properties?: Record<string, unknown>; required?: string[] }
        >;
      };
      paths: Record<
        string,
        Record<
          string,
          {
            responses: Record<
              string,
              { content: Record<string, { schema: Record<string, unknown> }> }
            >;
          }
        >
      >;
    };
    const schemaRef = (path: string, method: string, status: string) =>
      spec.paths[path][method].responses[status].content['application/json'].schema.$ref;
    for (const item of Object.values(spec.paths))
      for (const op of Object.values(item))
        for (const response of Object.values(op.responses))
          for (const media of Object.values(response.content))
            expect(media.schema).toBeDefined();
    expect(Object.keys(spec.components.schemas.ApiError.properties ?? {})).toEqual([
      'statusCode',
      'message',
      'error',
    ]);
    expect(schemaRef('/api/v1/settings/export/jobs', 'post', '401')).toBe(
      '#/components/schemas/ApiError',
    );
    expect(schemaRef('/api/v1/jobs/{id}', 'get', '404')).toBe(
      '#/components/schemas/ApiError',
    );
    expect(schemaRef('/api/v1/jobs/{id}/result', 'get', '409')).toBe(
      '#/components/schemas/ApiError',
    );
    expect(schemaRef('/docs-mcp', 'post', '400')).toBe('#/components/schemas/ApiError');
    expect(schemaRef('/ask', 'get', '400')).toBe('#/components/schemas/Error');
    expect(spec.components.schemas.ExportJob.required).toContain('links');
    expect(spec.components.schemas.ExportJob.properties).toHaveProperty('error');
    expect(
      spec.paths['/ask'].get.responses['200'].content['text/event-stream'].schema,
    ).toEqual({ type: 'string' });
    expect(
      Object.keys(spec.paths['/api/v1/jobs/{id}/result'].get.responses['200'].content),
    ).toEqual([
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/json',
    ]);
    expect(
      Object.keys(
        spec.paths['/.well-known/http-message-signatures-directory'].get.responses['200']
          .content,
      ),
    ).toEqual([
      'application/http-message-signatures-directory+json',
      'application/json',
    ]);
  });

  it('developer pages carry indexable structured data and social tags', async () => {
    const body = (await trustPageResponse('/mcp')?.text()) ?? '';
    expect(body).toContain('<meta name="robots" content="index, follow" />');
    expect(body).toContain('property="og:title"');
    expect(body).toContain('"@type":"WebPage"');
    expect(body).toContain('"@type":"BreadcrumbList"');
    expect(body).toContain('https://shlanu.com/mcp#webpage');
  });

  it('sitemap has no fake en alternate on Hebrew pages', () => {
    const sitemap = readFileSync(new URL('../../public/sitemap.xml', import.meta.url), 'utf8');
    const enAlternates = sitemap.match(/hreflang="en" href="([^"]*)"/g) ?? [];
    expect(enAlternates).toEqual([
      'hreflang="en" href="https://shlanu.com/en"',
      'hreflang="en" href="https://shlanu.com/en"',
    ]);
    // In-app languages without a public URL get no alternate either.
    expect(sitemap).not.toMatch(/hreflang="(es|fr|de|ar|ru|pt-BR)"/);
  });

  it('robots.txt disallows share/oauth/agent paths for every agent', () => {
    const robots = readFileSync(new URL('../../public/robots.txt', import.meta.url), 'utf8');
    for (const rule of ['Disallow: /share', 'Disallow: /oauth/', 'Disallow: /agent/']) {
      expect(robots.split(rule).length - 1).toBeGreaterThanOrEqual(10);
    }
  });

  it('catalogs and agent card describe the real OAuth/MCP surface', () => {
    for (const name of ['ai-catalog.json', 'ard.json']) {
      const raw = readFileSync(
        new URL(`../../public/.well-known/${name}`, import.meta.url),
        'utf8',
      );
      expect(raw).not.toContain('no public OAuth or MCP server');
      expect(raw).toContain('OAuth 2.1');
    }
    const card = readFileSync(
      new URL('../../public/.well-known/agent-card.json', import.meta.url),
      'utf8',
    );
    expect(card).not.toContain('no public API or MCP server');
    expect(card).toContain('OAuth 2.1');
  });
});
