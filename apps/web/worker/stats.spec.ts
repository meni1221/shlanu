import { describe, expect, it, vi } from 'vitest';
import { statsResponse } from './stats';

describe('statsResponse', () => {
  it('returns aggregate counts only, keeping the secret server-side', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        registeredUsers: 34,
        activeTokens: 2,
        usersWithToken: 1,
        usersWhoUsedToken: 1,
        usersWithOauth: 0,
        usersWithActiveOauth: 0,
        secretLeak: 'nope',
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const response = await statsResponse({
      ASSETS: { fetch: vi.fn() },
      API_ORIGIN: 'https://api.example.com',
      DIGEST_SECRET: 'server-only',
    });
    const body = await response.json();

    expect(body.registeredUsers).toBe(34);
    expect(body).not.toHaveProperty('secretLeak');
    expect(JSON.stringify(body)).not.toContain('server-only');
    expect(fetchMock.mock.calls[0][1].headers['x-digest-secret']).toBe('server-only');
    vi.unstubAllGlobals();
  });

  it('answers 503 when not configured', async () => {
    const response = await statsResponse({ ASSETS: { fetch: vi.fn() } });
    expect(response.status).toBe(503);
  });
});
