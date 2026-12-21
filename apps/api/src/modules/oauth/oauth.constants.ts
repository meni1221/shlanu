import { AGENT_SCOPES } from '../agent/agent.constants';

/**
 * OAuth 2.1 authorization server for the Shlanu MCP resource.
 *
 * The issuer is the public origin; the Worker proxies /oauth/*,
 * /agent/* and the .well-known discovery documents to this API, so the
 * discovery chain an agent walks is:
 *   401 WWW-Authenticate -> /.well-known/oauth-protected-resource
 *   -> authorization_servers[0] -> /.well-known/oauth-authorization-server
 *   -> authorization / token / registration endpoints.
 */
export const OAUTH_ISSUER = (process.env.OAUTH_ISSUER ?? 'https://shlanu.com').replace(/\/$/, '');

/** Canonical MCP resource identifiers (RFC 8707 resource indicators). */
export const OAUTH_RESOURCES = [`${OAUTH_ISSUER}/mcp`, `${OAUTH_ISSUER}/v1/mcp`] as const;

export const OAUTH_SCOPES = [...AGENT_SCOPES, 'openid', 'profile', 'offline_access'] as const;
export type OAuthScope = (typeof OAUTH_SCOPES)[number];

export const isOAuthScope = (value: unknown): value is OAuthScope =>
  typeof value === 'string' && (OAUTH_SCOPES as readonly string[]).includes(value);

/** Least-privilege default when a client asks for no scope at all. */
export const DEFAULT_SCOPES: OAuthScope[] = [
  'tasks:read',
  'calendar:read',
  'shopping:read',
  'budget:read',
];

/** Human-readable scope descriptions for the consent screen (Hebrew first). */
export const SCOPE_DESCRIPTIONS: Record<OAuthScope, string> = {
  'tasks:read': 'קריאת משימות המשפחה',
  'tasks:write': 'הוספה והשלמה של משימות',
  'calendar:read': 'קריאת היומן המשפחתי',
  'shopping:read': 'קריאת רשימת הקניות המשותפת',
  'shopping:write': 'הוספת פריטים לרשימת הקניות',
  'budget:read': 'צפייה בסיכום התקציב המשפחתי',
  'calendar:write': 'הוספה, עריכה ומחיקה של אירועי יומן',
  'budget:write': 'הוספה, עריכה ומחיקה של הוצאות ותקציבים',
  'baby:read': 'קריאת מעקב התינוק',
  'baby:write': 'הוספה, עריכה ומחיקה במעקב התינוק',
  'family:read': 'קריאת פרטי המשפחה והחברים',
  'family:write': 'עריכת המשפחה וניהול הזמנות',
  'notifications:read': 'קריאת ההתראות שלך',
  'notifications:write': 'סימון התראות כנקראו',
  'profile:read': 'קריאת הפרופיל וההעדפות שלך',
  'profile:write': 'עריכת הפרופיל וההעדפות שלך',
  openid: 'זיהוי החשבון שלך',
  profile: 'שם התצוגה והאימייל שלך',
  offline_access: 'גישה מתמשכת בלי להתחבר מחדש בכל פעם',
};

export const ACCESS_TOKEN_TTL_SECONDS = 3600;
export const REFRESH_TOKEN_TTL_SECONDS = 90 * 24 * 3600;
export const CODE_TTL_SECONDS = 600;
export const CLAIM_TTL_SECONDS = 600;

/** auth.md (WorkOS) claim grant: polling the token endpoint after approval. */
export const CLAIM_GRANT_TYPE = 'urn:workos:agent-auth:grant-type:claim';
