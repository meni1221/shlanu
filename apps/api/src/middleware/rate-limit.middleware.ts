import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';

const STRICT_PATHS = [
  '/api/v1/auth/register',
  '/api/v1/auth/login',
  '/api/v1/auth/google',
  '/api/v1/auth/google/code',
  '/api/v1/auth/forgot-password',
  '/api/v1/auth/reset-password',
  '/api/v1/settings/password',
  '/api/v1/families/invitations/accept',
  '/api/v1/agent/tokens',
  '/oauth/token',
  '/oauth/register',
  '/oauth/revoke',
  '/oauth/introspect',
  '/agent/identity',
  '/agent/identity/claim',
  '/agent/claim',
];

export const isStrictRateLimitPath = (method: string, path: string): boolean =>
  method === 'POST' && STRICT_PATHS.some((strictPath) => path === strictPath);


const rateLimitHandler = (code: string, message: string) => (req: Request, res: Response) => {
  const resetTime = (req as Request & { rateLimit?: { resetTime?: Date } }).rateLimit?.resetTime;
  const retryAfter = resetTime ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000)) : 60;
  res.setHeader('Retry-After', String(retryAfter));
  res.status(429).json({ error: { code, message } });
};

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  private readonly logger = new Logger(RateLimitMiddleware.name);

  private readonly generalLimiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? '900000', 10),
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS ?? '300', 10),
    handler: rateLimitHandler('RATE_LIMIT_EXCEEDED', 'התעברת על מגבלת הבקשות. נסו שוב מאוחר יותר.'),
    standardHeaders: true,
    legacyHeaders: false,
  });

  private readonly authLimiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? '900000', 10),
    max: parseInt(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS ?? '20', 10),
    handler: rateLimitHandler('AUTH_RATE_LIMIT_EXCEEDED', 'יותר מדי ניסיונות התחברות. נסו שוב בעוד 15 דקות.'),
    standardHeaders: true,
    legacyHeaders: false,
  });

  use(req: Request, res: Response, next: NextFunction) {
    if (isStrictRateLimitPath(req.method, req.path)) {
      return this.authLimiter(req, res, next);
    }

    return this.generalLimiter(req, res, next);
  }
}
