import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  APP_TIMEZONE: z.string().default('Asia/Kolkata'),
  DEFAULT_CURRENCY: z.string().default('INR'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  API_BASE_URL: z.string().default('http://localhost:5000'),

  MONGODB_URI: z.string().optional().default(''),
  USE_MEMORY_DB: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  AUTO_SEED_DEMO: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v !== 'false'),

  JWT_ACCESS_SECRET: z.string().min(16).default('dev-only-access-secret-change-in-production-32chars'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev-only-refresh-secret-change-in-production-32chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  CSRF_SECRET: z.string().min(16).default('dev-only-csrf-secret-change-in-production-32chars'),
  COOKIE_DOMAIN: z.string().optional().default(''),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),

  DEMO_MODE: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v !== 'false'),
  FLIGHT_PROVIDER: z.enum(['demo', 'live']).default('demo'),
  HOTEL_PROVIDER: z.enum(['demo', 'live']).default('demo'),
  TRAIN_PROVIDER: z.enum(['demo', 'live']).default('demo'),
  BUS_PROVIDER: z.enum(['demo', 'live']).default('demo'),
  CAB_PROVIDER: z.enum(['demo', 'live']).default('demo'),

  PAYMENT_PROVIDER: z.enum(['demo', 'razorpay']).default('demo'),
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),

  EMAIL_PROVIDER: z.enum(['demo', 'brevo']).default('demo'),
  BREVO_API_KEY: z.string().optional().default(''),
  EMAIL_FROM_ADDRESS: z.string().email().default('no-reply@yatramitra.in'),
  EMAIL_FROM_NAME: z.string().min(1).max(120).default('Yatra Mitra'),
  EMAIL_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(10000),

  AI_PROVIDER: z.enum(['fallback', 'gemini', 'openai']).default('fallback'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.0-flash'),
  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),

  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(400),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),

  SEED_ADMIN_EMAIL: z.string().email().default('admin@yatramitra.in'),
  SEED_ADMIN_PASSWORD: z.string().default('Admin@Yatra2026!'),
  SEED_SUPER_ADMIN_EMAIL: z.string().email().default('superadmin@yatramitra.in'),
  SEED_SUPER_ADMIN_PASSWORD: z.string().default('Super@Yatra2026!'),
  SEED_DEMO_USER_EMAIL: z.string().email().default('traveller@yatramitra.in'),
  SEED_DEMO_USER_PASSWORD: z.string().default('Travel@Yatra2026!'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

if (env.NODE_ENV === 'production') {
  const weakSecrets = [
    'dev-only-access-secret-change-in-production-32chars',
    'dev-only-refresh-secret-change-in-production-32chars',
    'dev-only-csrf-secret-change-in-production-32chars',
  ];
  if (
    weakSecrets.includes(env.JWT_ACCESS_SECRET) ||
    weakSecrets.includes(env.JWT_REFRESH_SECRET) ||
    weakSecrets.includes(env.CSRF_SECRET)
  ) {
    throw new Error('Production startup aborted: default dev secrets must be replaced with strong secrets.');
  }
  if (!env.MONGODB_URI || env.USE_MEMORY_DB) {
    throw new Error('Production startup aborted: MONGODB_URI must be configured and USE_MEMORY_DB must be false.');
  }
}

export const allowedOrigins = env.CLIENT_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

if (env.EMAIL_PROVIDER === 'brevo') {
  if (!env.BREVO_API_KEY.trim()) {
    throw new Error('Email startup aborted: BREVO_API_KEY is required when EMAIL_PROVIDER=brevo.');
  }
  if (env.BREVO_API_KEY.trim().startsWith('xsmtpsib-')) {
    throw new Error('Email startup aborted: BREVO_API_KEY must be a Brevo REST API key (xkeysib-...), not an SMTP key.');
  }
}
