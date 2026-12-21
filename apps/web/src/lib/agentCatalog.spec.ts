import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type Entry = {
  identifier: string;
  displayName: string;
  type: string;
  url?: string;
  data?: unknown;
  representativeQueries?: string[];
  trustManifest?: { identity?: string };
  card?: {
    $schema: string;
    name: string;
    description: string;
    remotes: Array<{ type: string; url: string }>;
  };
};

const load = (name: string) =>
  JSON.parse(
    readFileSync(new URL(`../../public/.well-known/${name}`, import.meta.url), 'utf8'),
  ) as { entries: Entry[] };

describe('agent catalogs (ard.json / ai-catalog.json)', () => {
  it.each(['ard.json', 'ai-catalog.json'])('%s has only valid, real entries', (name) => {
    const { entries } = load(name);
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      expect(entry.identifier).toMatch(/^urn:air:shlanu\.com:[a-z-]+:[a-z-]+$/);
      expect(entry.displayName.length).toBeGreaterThan(0);
      expect(entry.type).toMatch(/^[a-z]+\/[a-z0-9.+-]+$/);
      // Exactly one of url/data, and every url is a real public shlanu.com page.
      expect(Boolean(entry.url) !== Boolean(entry.data)).toBe(true);
      expect(entry.url).toMatch(/^https:\/\/shlanu\.com\//);
      expect(entry.representativeQueries?.length).toBeGreaterThanOrEqual(2);
      expect(entry.representativeQueries?.length).toBeLessThanOrEqual(5);
      expect(entry.trustManifest?.identity).toBe('https://shlanu.com/');
    }
  });
});

describe('orank 80: inline MCP server cards in the catalogs', () => {
  it.each(['ard.json', 'ai-catalog.json'])('%s cards match their servers', (name) => {
    const { entries } = load(name);
    const byId = new Map(entries.map((e) => [e.identifier, e]));
    const docs = byId.get('urn:air:shlanu.com:mcp:docs')?.card;
    expect(docs?.$schema).toBe('https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json');
    expect(docs?.remotes[0].url).toBe('https://shlanu.com/docs-mcp');
    expect(docs?.description.length).toBeLessThanOrEqual(100);
    const main = byId.get('urn:air:shlanu.com:mcp:server')?.card;
    expect(main?.remotes[0].url).toBe('https://shlanu.com/mcp');
    expect(main?.description.length).toBeLessThanOrEqual(100);
  });
});
