import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { generateCsrfToken, verifyCsrfToken } from '../utils/crypto.js';
import { Errors } from '../utils/errors.js';
import { ACCESS_COOKIE, CSRF_COOKIE, REFRESH_COOKIE } from './auth.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_EXEMPT_PATHS = new Set([
  '/api/v1/payments/webhooks/razorpay',
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/forgot-password',
  '/api/v1/auth/reset-password',
  '/api/v1/auth/verify-email',
  '/api/v1/newsletter/subscribe',
]);

export function csrfCookieOptions() {
  return {
    httpOnly: false, // Readable by frontend JS for double-submit header
    secure: env.COOKIE_SECURE || env.NODE_ENV === 'production',
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

export function authCookieOptions(maxAgeMs: number) {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE || env.NODE_ENV === 'production',
    sameSite: env.COOKIE_SAME_SITE,
    maxAge: maxAgeMs,
    path: '/',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

export function issueCsrfCookie(res: Response): string {
  const token = generateCsrfToken();
  res.cookie(CSRF_COOKIE, token, csrfCookieOptions());
  return token;
}

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) return next();
  if (CSRF_EXEMPT_PATHS.has(req.path)) return next();

  // Bearer-token requests without auth cookies are not susceptible to cookie CSRF
  const hasAuthCookie = Boolean(req.cookies?.[ACCESS_COOKIE] || req.cookies?.[REFRESH_COOKIE]);
  if (!hasAuthCookie) return next();

  const headerToken = req.headers['x-csrf-token'];
  const cookieToken = req.cookies?.[CSRF_COOKIE];
  if (
    typeof headerToken !== 'string' ||
    typeof cookieToken !== 'string' ||
    headerToken !== cookieToken ||
    !verifyCsrfToken(headerToken)
  ) {
    return next(Errors.forbidden('CSRF security token missing or invalid. Please refresh the page.'));
  }

  next();
}
