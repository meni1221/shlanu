import { describe, expect, it } from 'vitest';
import {
  apiCatalogResponse,
  handleAsk,
  handleMarkdownTwin,
  markdownFor,
  negotiatedMarkdown,
  trustPageResponse,
  wantsMarkdown,
  withLinkHeaders,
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
    expect(negotiatedMarkdown(html, '/')).toBeNull();
    expect(markdownFor('/app')).toBeNull();
  });
});

describe('link headers, api catalog, trust pages', () => {
  it('adds RFC 8288 Link headers', () => {
    const res = withLinkHeaders(new Response('<html></html>'), '/');
    const link = res.headers.get('Link') ?? '';
    expect(link).toContain('rel="sitemap"');
    expect(link).toContain('</index.md>; rel="alternate"; type="text/markdown"');
    expect(link).toContain('rel="api-catalog"');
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
