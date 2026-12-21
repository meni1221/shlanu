import { ValidationPipe } from '@nestjs/common';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { NestApplicationOptions } from '@nestjs/common/interfaces/nest-application-options.interface';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { createLogger } from './logging/logger';
import { SentryExceptionFilter } from './logging/sentry-exception.filter';
import { RequestIdMiddleware } from './middleware/request-id.middleware';
import { LoggingMiddleware } from './middleware/logging.middleware';
import { SecurityHeadersMiddleware } from './middleware/security-headers.middleware';
import { RateLimitMiddleware } from './middleware/rate-limit.middleware';
import { CsrfMiddleware } from './middleware/csrf.middleware';
import { frontendOriginsFromEnv } from './middleware/origin';
import { AuthMiddleware } from './middleware/auth.middleware';
import { PrismaService } from './database/prisma.service';
import { bindPrismaClient } from './modules/auth/session.store';
import { bindErrorRecorder } from './logging/error-recorder';
import { AppModule } from './app.module';
import { ErrorResponseDto, RESPONSE_MODELS } from './api-docs';

/**
 * Applies every global concern — cookies, security headers, rate limiting, CSRF,
 * session resolution, validation, CORS and Swagger — to a Nest application.
 *
 * Kept separate from `main.ts` so the HTTP surface of the server is defined in a
 * single, reviewable place.
 */
export const configureApp = (app: NestExpressApplication): NestExpressApplication => {
  // One proxy sits in front in every deployment — Vite in development, nginx in
  // production — and it is the only one. Trusting exactly that hop makes `req.ip`
  // the client that called rather than the proxy, which is what the request log
  // and the rate limiter mean by "who".
  app.set('trust proxy', 1);

  // The session store is a module singleton (the auth middleware is built by
  // hand below), so it receives the database client once, here.
  bindPrismaClient(app.get(PrismaService));
  bindErrorRecorder(app.get(PrismaService));

  app.use(cookieParser());
  app.use(new RequestIdMiddleware().use.bind(new RequestIdMiddleware()));
  app.use(new LoggingMiddleware().use.bind(new LoggingMiddleware()));
  app.use(new SecurityHeadersMiddleware().use.bind(new SecurityHeadersMiddleware()));
  app.use(new RateLimitMiddleware().use.bind(new RateLimitMiddleware()));
  app.use(new CsrfMiddleware().use.bind(new CsrfMiddleware()));
  app.use(new AuthMiddleware().use.bind(new AuthMiddleware()));

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  // Counts unexpected (5xx) failures in our own database, reports them to
  // Sentry when SENTRY_DSN is set, and preserves Nest's default responses.
  app.useGlobalFilters(new SentryExceptionFilter(app.get(HttpAdapterHost).httpAdapter));

  // Agent-facing endpoints (OAuth, auth.md claim, MCP) are called by external
  // MCP hosts, including browser-based ones, and never rely on the session
  // cookie: they answer CORS preflights for any origin. The consent pages
  // (/oauth/authorize, /agent/claim) are deliberately not in this list.
  app.use((req: Request, res: Response, next: NextFunction) => {
    const agentPath =
      req.path.startsWith('/.well-known/oauth-') ||
      req.path === '/oauth/token' ||
      req.path === '/oauth/register' ||
      req.path === '/oauth/revoke' ||
      req.path === '/oauth/introspect' ||
      req.path === '/oauth/userinfo' ||
      req.path === '/agent/identity' ||
      req.path === '/agent/identity/claim' ||
      req.path === '/api/v1/mcp' ||
      req.path === '/api/v1/docs-mcp';
    if (!agentPath) return next();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Idempotency-Key, MCP-Protocol-Version');
    res.setHeader('Access-Control-Expose-Headers', 'WWW-Authenticate, RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset, RateLimit-Policy, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After');
    if (req.method === 'OPTIONS') return res.status(204).send();
    return next();
  });

  app.enableCors({
    origin: frontendOriginsFromEnv(),
    credentials: true,
  });

  // The docs are public: they describe the shape of the API, not anyone's data.
  // A cookie-authenticated API cannot be tried out from a page hosted elsewhere,
  // and every protected route answers 401 on its own.
  const config = new DocumentBuilder()
    .setTitle('Shlanu API')
    .setDescription(
      [
        'Family life management API — tasks, calendar, the baby routine and the household budget, for one family at a time.',
        '',
        '**Authentication.** Protected routes authenticate with the `session` cookie that',
        '`POST /api/v1/auth/login` sets. It is `HttpOnly`, so browser code cannot read it,',
        'and there is no bearer token to copy. Use **Authorize** below after a login call',
        'if you are trying routes from this page.',
        '',
        '**CSRF.** Requests that change state are also checked against `Origin`/`Referer`;',
        'a mismatch is refused with `403 CSRF_ORIGIN_MISMATCH`.',
        '',
        '**Envelopes.** Reads answer `{ data }`, paginated reads `{ data, hasMore }`,',
        'and writes either the document or `{ success: true }`.',
        '',
        '**Errors.** `{ statusCode, message, error }`, with `X-Request-Id` on every',
        'response so a report can be traced in the server log.',
      ].join('\n')
    )
    .setVersion('1.0')
    .setContact('Shlanu', 'https://github.com/meni1221/shlanu', 'levi-tec')
    .addCookieAuth(
      'session',
      {
        type: 'apiKey',
        in: 'cookie',
        name: 'session',
        description: 'HTTP-only session cookie, issued on register and login.',
      },
      'session'
    )
    .addTag('auth', 'Registration, login, logout and the current user')
    .addTag('families', 'The family, its members and invitations')
    .addTag('tasks', 'The shared to-do list')
    .addTag('calendar', 'Family events')
    .addTag('baby', 'Babies and their logs')
    .addTag('budget', 'Budgets and expenses')
    .addTag('notifications', 'In-app notifications')
    .addTag('digest', 'The morning summary, and the scheduler that triggers it')
    .addTag('settings', 'Profile, preferences and password')
    .addTag('dashboard', 'The one-screen summary')
    .addTag('health', 'Liveness and database check')
    .build();
  const document = SwaggerModule.createDocument(app, config, {
    // Responses are documented with `$ref`s to these classes; registering them
    // up front keeps "/api/docs-json" free of dangling references.
    extraModels: [ErrorResponseDto, ...RESPONSE_MODELS],
  });
  SwaggerModule.setup('api/docs', app, document, {
    customSiteTitle: 'Shlanu API',
    swaggerOptions: {
      // Routes stay collapsed: the list is long and the tags are the index.
      docExpansion: 'none',
      operationsSorter: 'method',
      tagsSorter: 'alpha',
      persistAuthorization: true,
      displayRequestDuration: true,
      filter: true,
      tryItOutEnabled: true,
    },
  });

  return app;
};

/** Creates a fully configured application without binding it to a port. */
export const createApp = async (
  options: NestApplicationOptions = {}
): Promise<NestExpressApplication> => {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: createLogger(),
    ...options,
  });
  return configureApp(app);
};
