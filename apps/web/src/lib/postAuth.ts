/**
 * Where an authenticated visitor of a public screen belongs.
 *
 * Someone who arrived from an invitation link (`/login?invite=…` or
 * `/register?invite=…`) must land on the approval screen, not the dashboard:
 * the token is the whole reason they signed in. Without it the dashboard is
 * the natural next stop.
 */
export const postAuthDestination = (search: string): string => {
  const invite = new URLSearchParams(search).get('invite');

  return invite ? `/app/settings?invite=${encodeURIComponent(invite)}` : '/app';
};
