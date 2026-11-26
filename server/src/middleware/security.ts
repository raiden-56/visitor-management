import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { randomUUID } from 'node:crypto';
import { ApiError } from '../utils/http';

export const globalLimiter = rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false });
export const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again in a few minutes.' } } });
/** Public pass lookups are rate-limited to make token enumeration impractical. */
export const passLimiter = rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false });

export function requestId(req: Request, res: Response, next: NextFunction) {
  req.requestId = (req.headers['x-request-id'] as string) || randomUUID();
  res.setHeader('X-Request-Id', req.requestId);
  next();
}

/**
 * CSRF mitigation for cookie-authenticated endpoints (refresh/logout): the refresh cookie is
 * SameSite=Strict and these endpoints additionally require a custom header that browsers
 * will not attach cross-origin without a CORS preflight.
 */
export function requireCsrfHeader(req: Request, _res: Response, next: NextFunction) {
  if (req.headers['x-requested-with'] !== 'GateFlow') throw ApiError.forbidden('Missing CSRF header');
  next();
}

export function requestLogger(req: Request, res: Response, next: NextFunction) {
  if (process.env.NODE_ENV === 'test') return next();
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    // Structured, PII-free access log
    console.log(JSON.stringify({ t: new Date().toISOString(), id: req.requestId, m: req.method, p: req.path, s: res.statusCode, ms: Math.round(ms), u: req.auth?.userId }));
  });
  next();
}
