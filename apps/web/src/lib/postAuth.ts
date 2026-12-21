/**
 * Where an authenticated visitor of a public screen belongs.
 *
 * Someone who arrived from an invitation link (`/login?invite=…` or
 * `/register?invite=…`) must land on the approval screen, not the dashboard:
 * the token is the whole reason they signed in. Without it the dashboard is
 * the natural next stop.
 */
export const postAuthDestination = (search: string): string => {
  const params = new URLSearchParams(search);
  // OAuth consent / agent claim: the authorization server sent the visitor to
  // sign in first; send them back to finish approving. Only our own OAuth
  // paths are honoured, never an arbitrary redirect target.
  const oauth = params.get('oauth');
  if (oauth && (oauth.startsWith('/oauth/authorize?') || oauth.startsWith('/agent/claim'))) {
    return oauth;
  }
  // Web Share Target: text shared into the app before signing in waits on
  // the share screen; send the user back to it. Only our own /share path
  // is honoured, never an arbitrary redirect target.
  const share = params.get('share');
  if (share && (share === '/share' || share.startsWith('/share?'))) {
    return share;
  }
  const invite = params.get('invite');

  return invite ? `/app/settings?invite=${encodeURIComponent(invite)}` : '/app';
};

/** True when the destination is a server page, not an SPA route. */
export const isServerDestination = (destination: string): boolean =>
  destination.startsWith('/oauth/') || destination.startsWith('/agent/');
