import type { Env } from './types';

const FIELDS = [
  'registeredUsers',
  'newUsersLast24Hours',
  'newUsersLast7Days',
  'usersWithSessionLast7Days',
  'usersWithSessionLast30Days',
  'totalFamilies',
  'familiesWithMultipleMembers',
  'familyMemberships',
  'averageFamilyMembers',
  'pendingInvitations',
  'acceptedInvitations',
  'tasksTotal',
  'tasksCompleted',
  'shoppingItemsTotal',
  'shoppingItemsBought',
  'calendarEventsTotal',
  'expensesTotal',
  'babyProfilesTotal',
  'babyLogsTotal',
  'notificationsTotal',
  'pushSubscriptionsTotal',
  'usersWithPushSubscription',
  'googleCalendarConnections',
  'familiesWithGoogleCalendar',
  'usersWhoConnectedGoogleCalendar',
  'activeTokens',
  'usersWithToken',
  'usersWhoUsedToken',
  'usersWithOauth',
  'usersWithActiveOauth',
] as const;

let cached: { at: number; body: string } | null = null;

export const statsResponse = async (env: Env): Promise<Response> => {
  if (!env.API_ORIGIN || !env.DIGEST_SECRET) {
    return Response.json(
      { error: { code: 'STATS_UNAVAILABLE', message: 'Stats are not configured' } },
      { status: 503 },
    );
  }
  if (cached && Date.now() - cached.at < 300_000) {
    return new Response(cached.body, {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
    });
  }
  const upstream = await fetch(new URL('/api/v1/analytics/mcp-stats', env.API_ORIGIN), {
    headers: { 'x-digest-secret': env.DIGEST_SECRET },
  });
  if (!upstream.ok) {
    return Response.json(
      { error: { code: 'STATS_UNAVAILABLE', message: 'Stats are unavailable' } },
      { status: 502 },
    );
  }
  const data = (await upstream.json()) as Record<string, unknown>;
  const body = JSON.stringify({
    ...Object.fromEntries(FIELDS.map((field) => [field, Number(data[field] ?? 0)])),
    sampledAt: new Date().toISOString(),
  });
  cached = { at: Date.now(), body };
  return new Response(body, {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
  });
};
