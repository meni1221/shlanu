import { describe, expect, it, vi } from 'vitest';
import { statsResponse } from './stats';

describe('statsResponse', () => {
  it('returns aggregate counts only, keeping the secret server-side', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        registeredUsers: 34,
        newUsersLast24Hours: 2,
        totalFamilies: 20,
        familiesWithMultipleMembers: 9,
        averageFamilyMembers: 1.55,
        tasksTotal: 100,
        activeTokens: 2,
        usersWithToken: 1,
        usersWhoUsedToken: 1,
        usersWithOauth: 0,
        usersWithActiveOauth: 0,
        usersByCountry: [{ countryCode: 'IL', users: 30 }],
        users: [{ displayName: 'First User', email: 'first@example.com' }],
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
    expect(body.newUsersLast24Hours).toBe(2);
    expect(body.totalFamilies).toBe(20);
    expect(body.familiesWithMultipleMembers).toBe(9);
    expect(body.averageFamilyMembers).toBe(1.55);
    expect(body.tasksTotal).toBe(100);
    expect(body).not.toHaveProperty('users');
    expect(body).not.toHaveProperty('usersByCountry');
    expect(body).not.toHaveProperty('secretLeak');
    expect(JSON.stringify(body)).not.toContain('First User');
    expect(JSON.stringify(body)).not.toContain('first@example.com');
    expect(JSON.stringify(body)).not.toContain('server-only');
    expect(fetchMock.mock.calls[0][1].headers['x-digest-secret']).toBe('server-only');
    vi.unstubAllGlobals();
  });

  it('answers 503 when not configured', async () => {
    const response = await statsResponse({ ASSETS: { fetch: vi.fn() } });
    expect(response.status).toBe(503);
  });
});
