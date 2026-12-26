import { afterEach, describe, expect, it, vi } from 'vitest';
import { isPublicPath, registerWebMcpTools } from './webmcp';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('isPublicPath', () => {
  it('accepts public pages and rejects app/auth screens', () => {
    expect(isPublicPath('/')).toBe(true);
    expect(isPublicPath('/privacy')).toBe(true);
    expect(isPublicPath('/accessibility/')).toBe(true);
    expect(isPublicPath('/app')).toBe(false);
    expect(isPublicPath('/app/tasks')).toBe(false);
    expect(isPublicPath('/invite/abc')).toBe(false);
  });
});

describe('registerWebMcpTools', () => {
  it('registers read-only navigation tools on a public page', async () => {
    const tools: Array<{ name: string; annotations?: Record<string, boolean>; execute: (i: Record<string, unknown>) => Promise<unknown> }> =
      [];
    vi.stubGlobal('window', { location: { pathname: '/' } });
    vi.stubGlobal('document', {
      modelContext: { registerTool: (tool: never) => tools.push(tool) },
    });
    vi.stubGlobal('navigator', {});

    const navigate = vi.fn();
    expect(registerWebMcpTools(navigate)).toBe(true);
    expect(tools.map((tool) => tool.name)).toEqual([
      'open_shlanu_topic',
      'list_shlanu_topics',
      'ask_shlanu',
      'open_shlanu_app',
    ]);

    for (const tool of tools) {
      expect(tool.annotations).toEqual(
        { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false });
    }

    await tools[0].execute({ topic: 'calendar' });
    expect(navigate).toHaveBeenCalledWith('/family-calendar');
  });

  it('does nothing inside the app', () => {
    vi.stubGlobal('window', { location: { pathname: '/app/tasks' } });
    vi.stubGlobal('document', { modelContext: { registerTool: vi.fn() } });
    vi.stubGlobal('navigator', {});
    expect(registerWebMcpTools(vi.fn())).toBe(false);
  });
});
