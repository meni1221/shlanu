import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Options,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import { PrismaService } from '../../database/prisma.service';
import {
  AuthorizeRequest,
  OAuthError,
  OAuthRedirect,
  OAuthService,
} from './oauth.service';
import { OAUTH_ISSUER, OAUTH_RESOURCES, SCOPE_DESCRIPTIONS } from './oauth.constants';

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Minimal consent / claim page, Hebrew RTL, no external assets. */
const page = (title: string, body: string): string => `<!doctype html>
<html lang="he" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)} | שלנו</title>
<style>
body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#f6f3ec;color:#1d2b23;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:16px;box-sizing:border-box}
main{background:#fff;border:1px solid #e3ddcf;border-radius:16px;max-width:440px;width:100%;padding:28px;box-shadow:0 8px 30px rgba(29,43,35,.08)}
h1{font-size:20px;margin:0 0 8px} p{line-height:1.55;color:#43534a}
ul{padding-inline-start:20px;line-height:1.9}
button{font:inherit;border-radius:10px;padding:12px 20px;cursor:pointer;border:1px solid #1d2b23}
.approve{background:#1d2b23;color:#fff;width:100%}
.deny{background:transparent;color:#1d2b23;width:100%;margin-top:10px}
input{font:inherit;font-size:22px;letter-spacing:6px;text-align:center;width:100%;padding:12px;border:1px solid #c9c2ae;border-radius:10px;box-sizing:border-box;margin:12px 0}
small{color:#7a857c}
</style></head><body><main>${body}</main></body></html>`;

const hiddenFields = (request: AuthorizeRequest): string =>
  [
    ['client_id', request.clientId],
    ['redirect_uri', request.redirectUri],
    ['response_type', 'code'],
    ['scope', request.scopes.join(' ')],
    ['code_challenge', request.codeChallenge],
    ['code_challenge_method', 'S256'],
    ...(request.state ? [['state', request.state]] : []),
    ...(request.resource ? [['resource', request.resource]] : []),
  ]
    .map(([name, value]) => `<input type="hidden" name="${name}" value="${escapeHtml(value)}">`)
    .join('');

/**
 * OAuth 2.1 authorization server + auth.md claim ceremony, served at the
 * public origin root (the Worker proxies these paths to the API):
 * discovery documents, authorize/consent, token, registration, revocation,
 * introspection, userinfo, and /agent/identity[/claim].
 */
@Controller()
export class OAuthController {
  constructor(
    private readonly oauth: OAuthService,
    private readonly prisma: PrismaService,
  ) {}

  // --- Discovery -----------------------------------------------------------

  @Get('.well-known/oauth-authorization-server')
  authorizationServerMetadata(@Res() res: Response) {
    this.json(res, this.oauth.authorizationServerMetadata());
  }

  @Get('.well-known/openid-configuration')
  openIdConfiguration(@Res() res: Response) {
    this.json(res, this.oauth.authorizationServerMetadata());
  }

  @Get('.well-known/oauth-protected-resource')
  protectedResource(@Res() res: Response) {
    this.json(res, this.oauth.protectedResourceMetadata());
  }

  @Get('.well-known/oauth-protected-resource/mcp')
  protectedResourceMcp(@Res() res: Response) {
    this.json(res, this.oauth.protectedResourceMetadata(OAUTH_RESOURCES[0]));
  }

  @Get('.well-known/oauth-protected-resource/v1/mcp')
  protectedResourceV1Mcp(@Res() res: Response) {
    this.json(res, this.oauth.protectedResourceMetadata(OAUTH_RESOURCES[1]));
  }

  // --- Authorization + consent ----------------------------------------------

  @Get('oauth/authorize')
  async authorize(
    @Req() req: AuthenticatedRequest,
    @Query() query: Record<string, string | undefined>,
    @Res() res: Response,
  ) {
    let request: AuthorizeRequest;
    try {
      request = await this.oauth.validateAuthorize(query);
    } catch (error) {
      return this.fail(res, error);
    }
    if (!req.user) {
      const back = `/oauth/authorize?${new URLSearchParams(
        Object.entries(query).filter(([, v]) => v !== undefined) as [string, string][],
      ).toString()}`;
      return res.redirect(302, `/login?oauth=${encodeURIComponent(back)}`);
    }
    const scopes = request.scopes
      .map((scope) => `<li>${escapeHtml(SCOPE_DESCRIPTIONS[scope])} <small>(${scope})</small></li>`)
      .join('');
    res
      .status(200)
      .type('html')
      .send(
        page(
          'אישור גישה',
          `<h1>לאשר גישה ל־${escapeHtml(request.clientName)}?</h1>
<p>האפליקציה מבקשת גישה לנתוני המשפחה שלך ב"שלנו":</p>
<ul>${scopes}</ul>
<p><small>הגישה מוגבלת למשפחה שלך בלבד, ואפשר לבטל אותה בכל רגע מההגדרות. לעולם אל תאשרו בקשה שלא ביקשתם בעצמכם.</small></p>
<form method="post" action="/oauth/authorize">${hiddenFields(request)}
<button class="approve" name="decision" value="approve" type="submit">אישור</button>
<button class="deny" name="decision" value="deny" type="submit">דחייה</button>
</form>`,
        ),
      );
  }

  @Post('oauth/authorize')
  async authorizeDecision(
    @Req() req: AuthenticatedRequest,
    @Body() body: Record<string, string | undefined>,
    @Res() res: Response,
  ) {
    if (!req.user) return res.redirect(302, '/login');
    let request: AuthorizeRequest;
    try {
      request = await this.oauth.validateAuthorize(body);
    } catch (error) {
      return this.fail(res, error);
    }
    if (body.decision !== 'approve') {
      return res.redirect(302, this.oauth.denyAuthorize(request));
    }
    const familyId = await this.familyIdFor(req.user.id, req.user.familyId);
    if (!familyId) {
      return res
        .status(400)
        .type('html')
        .send(page('אין משפחה', '<h1>עדיין אין משפחה בחשבון</h1><p>צרו משפחה באפליקציה ואז נסו שוב.</p>'));
    }
    const target = await this.oauth.approveAuthorize(request, req.user.id, familyId);
    return res.redirect(302, target);
  }

  // --- Token / registration / revocation -------------------------------------

  @Post('oauth/token')
  @HttpCode(200)
  async token(@Body() body: Record<string, string | undefined>, @Res() res: Response) {
    try {
      const tokens = await this.oauth.token(body ?? {});
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Pragma', 'no-cache');
      this.json(res, tokens);
    } catch (error) {
      this.fail(res, error);
    }
  }

  @Post('oauth/register')
  @HttpCode(201)
  async register(@Body() body: Record<string, unknown>, @Res() res: Response) {
    try {
      this.json(res, await this.oauth.registerClient(body ?? {}), 201);
    } catch (error) {
      this.fail(res, error);
    }
  }

  @Post('oauth/revoke')
  @HttpCode(200)
  async revoke(@Body() body: Record<string, string | undefined>, @Res() res: Response) {
    await this.oauth.revoke(body?.token);
    this.json(res, {});
  }

  @Post('oauth/introspect')
  @HttpCode(200)
  async introspect(@Body() body: Record<string, string | undefined>, @Res() res: Response) {
    this.json(res, await this.oauth.introspect(body?.token));
  }

  @Get('oauth/userinfo')
  async userinfo(@Headers('authorization') authorization: string | undefined, @Res() res: Response) {
    try {
      const bearer = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
      this.json(res, await this.oauth.userinfo(bearer));
    } catch (error) {
      if (error instanceof OAuthError && error.status === 401) {
        res.setHeader(
          'WWW-Authenticate',
          `Bearer resource_metadata="${OAUTH_ISSUER}/.well-known/oauth-protected-resource"`,
        );
      }
      this.fail(res, error);
    }
  }

  // --- auth.md service_auth claim ceremony ------------------------------------

  @Post('agent/identity')
  @HttpCode(200)
  async agentIdentity(@Body() body: Record<string, unknown>, @Res() res: Response) {
    try {
      this.json(res, await this.oauth.startClaim(body ?? {}));
    } catch (error) {
      this.fail(res, error);
    }
  }

  @Post('agent/identity/claim')
  @HttpCode(200)
  async agentIdentityClaim(@Body() body: Record<string, unknown>, @Res() res: Response) {
    try {
      this.json(res, await this.oauth.restartClaim(body ?? {}));
    } catch (error) {
      this.fail(res, error);
    }
  }

  @Options('agent/identity')
  @HttpCode(204)
  agentIdentityOptions(@Res() res: Response) {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(204).send();
  }

  @Options('agent/identity/claim')
  @HttpCode(204)
  agentIdentityClaimOptions(@Res() res: Response) {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(204).send();
  }

  /** The page the user opens to type the code the agent showed them. */
  @Get('agent/claim')
  claimPage(
    @Req() req: AuthenticatedRequest,
    @Query('user_code') userCode: string | undefined,
    @Res() res: Response,
  ) {
    if (!req.user) {
      const back = `/agent/claim${userCode ? `?user_code=${encodeURIComponent(userCode)}` : ''}`;
      return res.redirect(302, `/login?oauth=${encodeURIComponent(back)}`);
    }
    res
      .status(200)
      .type('html')
      .send(
        page(
          'אישור סוכן',
          `<h1>אישור גישה לסוכן</h1>
<p>הזינו את הקוד בן 6 הספרות שהסוכן הציג לכם. האישור נותן לו גישה לנתוני המשפחה שלכם בהיקף שביקש, ואפשר לבטל בכל רגע מההגדרות.</p>
<form method="post" action="/agent/claim">
<input name="user_code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" value="${escapeHtml(userCode ?? '')}" required>
<button class="approve" name="decision" value="approve" type="submit">אישור</button>
<button class="deny" name="decision" value="deny" type="submit">דחייה</button>
</form>`,
        ),
      );
  }

  @Post('agent/claim')
  async claimDecision(
    @Req() req: AuthenticatedRequest,
    @Body() body: Record<string, string | undefined>,
    @Res() res: Response,
  ) {
    if (!req.user) return res.redirect(302, '/login');
    const familyId = await this.familyIdFor(req.user.id, req.user.familyId);
    const user = await this.prisma.user.findUnique({
      where: { id: req.user.id },
      select: { email: true },
    });
    if (!familyId || !user) {
      return res
        .status(400)
        .type('html')
        .send(page('אין משפחה', '<h1>עדיין אין משפחה בחשבון</h1><p>צרו משפחה באפליקציה ואז נסו שוב.</p>'));
    }
    try {
      const result = await this.oauth.completeClaim(
        body.user_code ?? '',
        body.decision === 'approve',
        req.user.id,
        familyId,
        user.email,
      );
      res
        .status(200)
        .type('html')
        .send(
          page(
            result.status === 'approved' ? 'אושר' : 'נדחה',
            result.status === 'approved'
              ? '<h1>הגישה אושרה ✅</h1><p>אפשר לחזור לסוכן. לביטול בכל רגע: הגדרות ← טוקני API.</p>'
              : '<h1>הבקשה נדחתה</h1><p>לא ניתנה גישה.</p>',
          ),
        );
    } catch (error) {
      const message = error instanceof OAuthError ? error.description : 'משהו השתבש';
      res.status(400).type('html').send(page('שגיאה', `<h1>לא הצלחנו</h1><p>${escapeHtml(message)}</p>`));
    }
  }

  // --- Helpers ------------------------------------------------------------------

  /** The session family, verified against membership (never trust it blindly). */
  private async familyIdFor(userId: string, sessionFamilyId: string): Promise<string | null> {
    const membership =
      (await this.prisma.familyMembership.findFirst({
        where: { userId, familyId: sessionFamilyId },
      })) ?? (await this.prisma.familyMembership.findFirst({ where: { userId } }));
    return membership?.familyId ?? null;
  }

  private json(res: Response, payload: unknown, status = 200) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.status(status).json(payload);
  }

  private fail(res: Response, error: unknown) {
    if (error instanceof OAuthRedirect) {
      res.redirect(302, error.url);
      return;
    }
    if (error instanceof OAuthError) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.status(error.status).json({ error: error.error, error_description: error.description });
      return;
    }
    throw error;
  }
}
