import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { getDbStatus } from './config/db.js';
import { allowedOrigins, env } from './config/env.js';
import { logger } from './config/logger.js';
import { csrfProtection } from './middleware/csrf.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { generalRateLimiter } from './middleware/rateLimit.js';
import { sanitizeRequest } from './middleware/validate.js';
import { openApiSpec } from './openapi.js';
import { adminRouter } from './routes/admin.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { bookingsRouter } from './routes/bookings.routes.js';
import { catalogRouter } from './routes/catalog.routes.js';
import { tripsRouter } from './routes/trips.routes.js';
import { userRouter } from './routes/user.routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: env.NODE_ENV === 'production' ? undefined : false,
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin) || env.NODE_ENV !== 'production') {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Idempotency-Key'],
    })
  );

  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(sanitizeRequest);

  if (env.NODE_ENV !== 'test') {
    app.use(
      pinoHttp({
        logger,
        autoLogging: {
          ignore: (req) => req.url === '/api/v1/health',
        },
      })
    );
  }

  // OpenAPI / Swagger Docs
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.get('/api/docs.json', (_req, res) => {
    res.json(openApiSpec);
  });

  // Health Check
  app.get('/api/v1/health', (_req, res) => {
    const db = getDbStatus();
    res.status(db.connected ? 200 : 503).json({
      success: db.connected,
      service: 'yatra-mitra-api',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      timezone: env.APP_TIMEZONE,
      currency: env.DEFAULT_CURRENCY,
      demoMode: env.DEMO_MODE,
      paymentProvider: env.PAYMENT_PROVIDER,
      emailProvider: env.EMAIL_PROVIDER,
      aiProvider: env.AI_PROVIDER,
      database: db,
    });
  });

  app.use('/api/v1', generalRateLimiter);
  app.use(csrfProtection);

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1', catalogRouter);
  app.use('/api/v1', bookingsRouter);
  app.use('/api/v1', tripsRouter);
  app.use('/api/v1', userRouter);
  app.use('/api/v1/admin', adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
