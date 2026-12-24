import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@yatra-mitra/shared';
import { env } from '../config/env.js';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  authenticate,
} from '../middleware/auth.js';
import { authCookieOptions, issueCsrfCookie } from '../middleware/csrf.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { recordAuditLog } from '../middleware/audit.js';
import { Notification, Session, User, UserProfile } from '../models/index.js';
import { buildTrustedFrontendUrl, sendTransactionalEmail } from '../services/emailProvider.js';
import {
  emailVerificationTemplate,
  passwordResetTemplate,
  welcomeEmailTemplate,
} from '../services/emailTemplates.js';
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyRefreshToken,
} from '../utils/crypto.js';
import { Errors } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';

export const authRouter = Router();

const ACCESS_MAX_AGE_MS = 15 * 60 * 1000;
const REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

async function issueSessionAndCookies(
  req: Request,
  res: Response,
  user: { _id: unknown; email: string; role: 'customer' | 'admin' | 'super_admin' }
) {
  const userId = String(user._id);
  const tokenId = crypto.randomUUID();
  const jti = crypto.randomUUID();

  const accessToken = signAccessToken({ sub: userId, email: user.email, role: user.role, sid: tokenId });
  const refreshToken = signRefreshToken({ sub: userId, sid: tokenId, jti });

  await Session.create({
    userId,
    tokenId,
    refreshTokenHash: hashToken(refreshToken),
    userAgent: req.headers['user-agent']?.slice(0, 512),
    ipAddress: req.ip,
    expiresAt: new Date(Date.now() + REFRESH_MAX_AGE_MS),
  });

  res.cookie(ACCESS_COOKIE, accessToken, authCookieOptions(ACCESS_MAX_AGE_MS));
  res.cookie(REFRESH_COOKIE, refreshToken, authCookieOptions(REFRESH_MAX_AGE_MS));
  const csrfToken = issueCsrfCookie(res);

  return { accessToken, csrfToken };
}

authRouter.get('/csrf', (_req, res) => {
  const csrfToken = issueCsrfCookie(res);
  sendSuccess(res, { csrfToken });
});

authRouter.post('/register', authRateLimiter, validate({ body: registerSchema }), async (req, res, next) => {
  try {
    const { fullName, email, password, phone, preferredLanguage } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      throw Errors.conflict('An account with this email address already exists.');
    }

    const passwordHash = await hashPassword(password);
    const verificationToken = generateOpaqueToken(24);
    const user = await User.create({
      fullName,
      email,
      passwordHash,
      phone: phone || undefined,
      role: 'customer',
      preferredLanguage,
      isEmailVerified: false,
      emailVerificationTokenHash: hashToken(verificationToken),
      emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    await UserProfile.create({ userId: user._id, country: 'India' });

    await Notification.create({
      userId: user._id,
      title: 'Welcome to Yatra Mitra!',
      message: 'Verify your email address and explore demo routes or plan a smart INR budget trip.',
      type: 'system',
      link: '/trip-planner',
    });

    const verifyUrl = buildTrustedFrontendUrl('/verify-email', { token: verificationToken });
    const dashboardUrl = buildTrustedFrontendUrl('/dashboard');
    const plannerUrl = buildTrustedFrontendUrl('/trip-planner');

    const welcomeTpl = welcomeEmailTemplate({ fullName, dashboardUrl, plannerUrl });
    const verifyTpl = emailVerificationTemplate({ fullName, verifyUrl, expiresInHours: 24 });

    await Promise.allSettled([
      sendTransactionalEmail({
        to: user.email,
        ...welcomeTpl,
        idempotencyKey: `welcome:${user._id}`,
      }),
      sendTransactionalEmail({
        to: user.email,
        ...verifyTpl,
        idempotencyKey: `verify-email:${user._id}:${user.emailVerificationExpiresAt?.getTime()}`,
      }),
    ]);

    const { accessToken, csrfToken } = await issueSessionAndCookies(req, res, user);

    await recordAuditLog({
      req,
      actorId: String(user._id),
      actorEmail: user.email,
      actorRole: user.role,
      action: 'AUTH_REGISTER',
      entityType: 'User',
      entityId: String(user._id),
      summary: 'New customer account registered',
    });

    sendSuccess(
      res,
      {
        user: {
          id: String(user._id),
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          isEmailVerified: user.isEmailVerified,
          preferredLanguage: user.preferredLanguage,
          phone: user.phone,
        },
        accessToken,
        csrfToken,
        ...(env.DEMO_MODE && env.EMAIL_PROVIDER === 'demo' ? { demoVerificationToken: verificationToken } : {}),
      },
      { statusCode: 201, message: 'Account created successfully.' }
    );
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authRateLimiter, validate({ body: loginSchema }), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email, deletedAt: { $exists: false } }).select('+passwordHash');

    if (!user || !user.isActive) {
      throw Errors.unauthorized('Invalid email or password.');
    }

    if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
      const minutes = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
      throw Errors.tooManyRequests(`Account temporarily locked due to repeated failed attempts. Try again in ${minutes} minute(s).`);
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      const attempts = (user.failedLoginAttempts ?? 0) + 1;
      const updates: Record<string, unknown> = { failedLoginAttempts: attempts };
      if (attempts >= MAX_FAILED_ATTEMPTS) {
        updates.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
        updates.failedLoginAttempts = 0;
      }
      await User.updateOne({ _id: user._id }, { $set: updates });
      throw Errors.unauthorized('Invalid email or password.');
    }

    await User.updateOne(
      { _id: user._id },
      { $set: { failedLoginAttempts: 0, lastLoginAt: new Date() }, $unset: { lockUntil: '' } }
    );

    const { accessToken, csrfToken } = await issueSessionAndCookies(req, res, user);
    const profile = await UserProfile.findOne({ userId: user._id }).lean();

    sendSuccess(
      res,
      {
        user: {
          id: String(user._id),
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          isEmailVerified: user.isEmailVerified,
          preferredLanguage: user.preferredLanguage,
          phone: user.phone,
          city: profile?.city,
          state: profile?.state,
        },
        accessToken,
        csrfToken,
      },
      { message: 'Signed in successfully.' }
    );
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    if (!refreshToken) {
      throw Errors.unauthorized('No refresh token available.');
    }

    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw Errors.unauthorized('Refresh session expired. Please log in again.');
    }

    const session = await Session.findOne({ tokenId: payload.sid, userId: payload.sub });
    if (!session || session.revokedAt || session.expiresAt.getTime() < Date.now()) {
      throw Errors.unauthorized('Session revoked or expired.');
    }

    const presentedHash = hashToken(refreshToken);
    // Reuse detection: if an already-rotated token is presented, revoke the entire session!
    if (session.refreshTokenHash !== presentedHash) {
      session.revokedAt = new Date();
      session.revokedReason = 'refresh_token_reuse_detected';
      await session.save();
      throw Errors.unauthorized('Security alert: session revoked. Please log in again.');
    }

    const user = await User.findOne({ _id: session.userId, isActive: true, deletedAt: { $exists: false } });
    if (!user) throw Errors.unauthorized('Account not available.');

    const newJti = crypto.randomUUID();
    const newAccessToken = signAccessToken({
      sub: String(user._id),
      email: user.email,
      role: user.role,
      sid: session.tokenId,
    });
    const newRefreshToken = signRefreshToken({
      sub: String(user._id),
      sid: session.tokenId,
      jti: newJti,
    });

    session.previousRefreshTokenHash = session.refreshTokenHash;
    session.refreshTokenHash = hashToken(newRefreshToken);
    session.expiresAt = new Date(Date.now() + REFRESH_MAX_AGE_MS);
    await session.save();

    res.cookie(ACCESS_COOKIE, newAccessToken, authCookieOptions(ACCESS_MAX_AGE_MS));
    res.cookie(REFRESH_COOKIE, newRefreshToken, authCookieOptions(REFRESH_MAX_AGE_MS));
    const csrfToken = issueCsrfCookie(res);

    sendSuccess(res, { accessToken: newAccessToken, csrfToken }, { message: 'Session refreshed.' });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    if (refreshToken) {
      try {
        const payload = verifyRefreshToken(refreshToken);
        await Session.updateOne(
          { tokenId: payload.sid },
          { $set: { revokedAt: new Date(), revokedReason: 'user_logout' } }
        );
      } catch {
        // Proceed clearing cookies anyway
      }
    }

    const clearOpts = {
      path: '/',
      ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
    };
    res.clearCookie(ACCESS_COOKIE, clearOpts);
    res.clearCookie(REFRESH_COOKIE, clearOpts);
    sendSuccess(res, { loggedOut: true }, { message: 'Signed out successfully.' });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticate, async (req, res, next) => {
  try {
    const [user, profile] = await Promise.all([
      User.findById(req.auth!.userId).lean(),
      UserProfile.findOne({ userId: req.auth!.userId }).lean(),
    ]);
    if (!user) throw Errors.notFound('User not found.');
    const csrfToken = issueCsrfCookie(res);

    sendSuccess(res, {
      user: {
        id: String(user._id),
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        preferredLanguage: user.preferredLanguage,
        phone: user.phone,
        city: profile?.city,
        state: profile?.state,
      },
      csrfToken,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/verify-email', validate({ body: verifyEmailSchema }), async (req, res, next) => {
  try {
    const tokenHash = hashToken(req.body.token);
    const user = await User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: { $gt: new Date() },
    });
    if (!user) throw Errors.badRequest('Verification link is invalid or expired.');

    user.isEmailVerified = true;
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    await user.save();

    sendSuccess(res, { verified: true }, { message: 'Email address verified successfully.' });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/forgot-password', authRateLimiter, validate({ body: forgotPasswordSchema }), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.body.email, isActive: true });
    let demoResetToken: string | undefined;

    if (user) {
      const token = generateOpaqueToken(24);
      user.passwordResetTokenHash = hashToken(token);
      user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();

      const resetUrl = buildTrustedFrontendUrl('/reset-password', { token });
      const resetTpl = passwordResetTemplate({
        fullName: user.fullName,
        resetUrl,
        expiresInMinutes: 60,
      });
      await sendTransactionalEmail({
        to: user.email,
        ...resetTpl,
      });

      if (env.DEMO_MODE && env.EMAIL_PROVIDER === 'demo') {
        demoResetToken = token;
      }
    }

    // Never leak whether email exists
    sendSuccess(
      res,
      { submitted: true, ...(demoResetToken ? { demoResetToken } : {}) },
      { message: 'If an account matches that email, a password reset link has been sent.' }
    );
  } catch (err) {
    next(err);
  }
});

authRouter.post('/reset-password', authRateLimiter, validate({ body: resetPasswordSchema }), async (req, res, next) => {
  try {
    const tokenHash = hashToken(req.body.token);
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    });
    if (!user) throw Errors.badRequest('Password reset link is invalid or expired.');

    user.passwordHash = await hashPassword(req.body.password);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    user.failedLoginAttempts = 0;
    user.lockUntil = undefined;
    await user.save();

    // Revoke all existing sessions on password reset
    await Session.updateMany(
      { userId: user._id, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date(), revokedReason: 'password_reset' } }
    );

    sendSuccess(res, { reset: true }, { message: 'Password updated successfully. Please sign in.' });
  } catch (err) {
    next(err);
  }
});
