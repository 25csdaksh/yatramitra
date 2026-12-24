import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@yatra-mitra/shared';
import { Errors } from '../utils/errors.js';
import { verifyAccessToken } from '../utils/crypto.js';
import { Session, User } from '../models/index.js';

export interface AuthContext {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  sessionId: string;
  authViaCookie: boolean;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export const ACCESS_COOKIE = 'ym_access';
export const REFRESH_COOKIE = 'ym_refresh';
export const CSRF_COOKIE = 'ym_csrf';

function extractAccessToken(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), viaCookie: false };
  }
  const cookieToken = req.cookies?.[ACCESS_COOKIE];
  if (cookieToken && typeof cookieToken === 'string') {
    return { token: cookieToken, viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const { token, viaCookie } = extractAccessToken(req);
    if (!token) {
      throw Errors.unauthorized('Please sign in to continue.');
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw Errors.unauthorized('Your session has expired. Please sign in again.');
    }

    const [user, session] = await Promise.all([
      User.findOne({ _id: payload.sub, isActive: true, deletedAt: { $exists: false } }).lean(),
      Session.findOne({ tokenId: payload.sid, userId: payload.sub, revokedAt: { $exists: false } }).lean(),
    ]);

    if (!user || !session || session.expiresAt.getTime() < Date.now()) {
      throw Errors.unauthorized('Your session is no longer valid. Please sign in again.');
    }

    req.auth = {
      userId: String(user._id),
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      sessionId: payload.sid,
      authViaCookie: viaCookie,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const { token, viaCookie } = extractAccessToken(req);
  if (!token) return next();
  try {
    const payload = verifyAccessToken(token);
    const user = await User.findOne({ _id: payload.sub, isActive: true, deletedAt: { $exists: false } }).lean();
    if (user) {
      req.auth = {
        userId: String(user._id),
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        sessionId: payload.sid,
        authViaCookie: viaCookie,
      };
    }
  } catch {
    // Public routes continue unauthenticated if optional token is invalid
  }
  next();
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      return next(Errors.unauthorized());
    }
    if (!allowedRoles.includes(req.auth.role)) {
      return next(Errors.forbidden('Insufficient permissions for this resource.'));
    }
    next();
  };
}
