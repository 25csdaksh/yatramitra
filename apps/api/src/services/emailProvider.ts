import { z } from 'zod';
import { allowedOrigins, env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { IdempotencyKey } from '../models/booking.model.js';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
  category?: string;
  idempotencyKey?: string;
  /** Optional test/override options */
  timeoutMs?: number;
  maxAttempts?: number;
  retryBaseDelayMs?: number;
}

export interface EmailSendResult {
  delivered: boolean;
  provider: 'brevo' | 'demo';
  messageId?: string;
  duplicate?: boolean;
  statusCode?: number;
  errorCode?: string;
  note?: string;
}

const BREVO_EMAIL_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
const emailAddressSchema = z.string().trim().email().max(254);

function hasHeaderInjection(value: string): boolean {
  return /[\r\n]/.test(value) || /%0[ad]/i.test(value);
}

function sanitizeHeaderText(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildTrustedFrontendUrl(pathname: string, query?: Record<string, string>): string {
  const primaryOrigin = allowedOrigins[0] || 'http://localhost:5173';
  const baseUrl = new URL(primaryOrigin);
  if (!['http:', 'https:'].includes(baseUrl.protocol)) {
    throw new Error('Untrusted frontend origin protocol.');
  }
  const normalizedPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const target = new URL(normalizedPath, baseUrl);
  if (!allowedOrigins.includes(target.origin)) {
    throw new Error('Frontend URL origin is not in allowedOrigins.');
  }
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      target.searchParams.set(k, v);
    }
  }
  return target.toString();
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

async function sleep(ms: number): Promise<void> {
  if (ms <= 0) return;
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function sendTransactionalEmail(message: EmailMessage): Promise<EmailSendResult> {
  // 1. Validate recipient and guard against header injection
  if (hasHeaderInjection(message.to) || hasHeaderInjection(message.subject)) {
    logger.warn({ category: message.category }, 'Blocked email dispatch due to header injection characters');
    return {
      delivered: false,
      provider: env.EMAIL_PROVIDER,
      errorCode: 'INVALID_HEADER',
      note: 'Email header contains disallowed newline characters.',
    };
  }

  const parsedEmail = emailAddressSchema.safeParse(message.to);
  if (!parsedEmail.success) {
    logger.warn({ category: message.category }, 'Blocked email dispatch due to invalid recipient address');
    return {
      delivered: false,
      provider: env.EMAIL_PROVIDER,
      errorCode: 'INVALID_RECIPIENT',
      note: 'Invalid recipient email address.',
    };
  }

  const recipient = parsedEmail.data;
  const safeSubject = sanitizeHeaderText(message.subject);
  const safeSenderName = sanitizeHeaderText(env.EMAIL_FROM_NAME);
  const safeSenderEmail = sanitizeHeaderText(env.EMAIL_FROM_ADDRESS);
  const plainText = message.text?.trim() || stripHtmlToText(message.html);

  // 2. Idempotency check
  if (message.idempotencyKey) {
    try {
      const existing = await IdempotencyKey.findOne({
        key: message.idempotencyKey,
        scope: 'email_dispatch',
      }).lean();
      if (existing) {
        const prev = existing.responseBody as { provider?: 'brevo' | 'demo'; messageId?: string } | undefined;
        return {
          delivered: existing.statusCode === 200,
          provider: prev?.provider ?? env.EMAIL_PROVIDER,
          messageId: prev?.messageId,
          duplicate: true,
          note: 'Skipped duplicate email dispatch (idempotent).',
        };
      }
    } catch {
      // Non-fatal: proceed if DB is unavailable (e.g. isolated unit test)
    }
  }

  // 3. Demo mode
  if (env.EMAIL_PROVIDER === 'demo') {
    logger.info(
      { to: recipient, subject: safeSubject, category: message.category, provider: 'demo' },
      '[DEMO EMAIL ADAPTER] Email logged locally (configure EMAIL_PROVIDER=brevo and BREVO_API_KEY for live delivery)'
    );
    if (message.idempotencyKey) {
      await IdempotencyKey.create({
        key: message.idempotencyKey,
        scope: 'email_dispatch',
        statusCode: 202,
        responseBody: { provider: 'demo' },
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      }).catch(() => {});
    }
    return {
      delivered: false,
      provider: 'demo',
      note: 'Logged in demo mode; no external email dispatched.',
    };
  }

  // 4. Brevo mode credential check (never silently fall back to demo mode)
  const apiKey = env.BREVO_API_KEY.trim();
  if (!apiKey) {
    logger.error({ category: message.category }, 'Brevo email failed: BREVO_API_KEY is missing');
    return {
      delivered: false,
      provider: 'brevo',
      errorCode: 'MISSING_CREDENTIALS',
      note: 'BREVO_API_KEY is required when EMAIL_PROVIDER=brevo.',
    };
  }
  if (apiKey.startsWith('xsmtpsib-')) {
    logger.error({ category: message.category }, 'Brevo email failed: SMTP key provided instead of REST API key');
    return {
      delivered: false,
      provider: 'brevo',
      errorCode: 'INVALID_KEY_TYPE',
      note: 'BREVO_API_KEY must be a Brevo v3 REST API key (xkeysib-...), not an SMTP key.',
    };
  }

  // 5. Brevo REST API request with timeout and bounded retries for transient errors
  const timeoutMs = message.timeoutMs ?? env.EMAIL_REQUEST_TIMEOUT_MS;
  const maxAttempts = Math.max(1, message.maxAttempts ?? 3);
  const retryBaseDelayMs = message.retryBaseDelayMs ?? 250;

  let lastResult: EmailSendResult = {
    delivered: false,
    provider: 'brevo',
    errorCode: 'UNKNOWN_ERROR',
    note: 'Brevo email delivery failed.',
  };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const resp = await fetch(BREVO_EMAIL_ENDPOINT, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { name: safeSenderName, email: safeSenderEmail },
          to: [{ email: recipient }],
          subject: safeSubject,
          htmlContent: message.html,
          textContent: plainText,
          ...(message.category ? { tags: [message.category] } : {}),
        }),
      });

      clearTimeout(timer);

      if (resp.ok) {
        const data = (await resp.json().catch(() => ({}))) as { messageId?: string };
        if (message.idempotencyKey) {
          await IdempotencyKey.create({
            key: message.idempotencyKey,
            scope: 'email_dispatch',
            statusCode: 200,
            responseBody: { provider: 'brevo', messageId: data.messageId },
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          }).catch(() => {});
        }
        return {
          delivered: true,
          provider: 'brevo',
          statusCode: resp.status,
          messageId: data.messageId,
        };
      }

      const errorText = await resp.text().catch(() => '');
      const errorCode =
        resp.status === 401 || resp.status === 403
          ? 'AUTH_ERROR'
          : resp.status === 429
            ? 'RATE_LIMITED'
            : resp.status >= 500
              ? 'SERVER_ERROR'
              : 'BAD_REQUEST';

      logger.error(
        { status: resp.status, errorCode, attempt, category: message.category, bodyPreview: errorText.slice(0, 200) },
        'Brevo email API returned error response'
      );

      lastResult = {
        delivered: false,
        provider: 'brevo',
        statusCode: resp.status,
        errorCode,
        note: `Brevo HTTP ${resp.status}`,
      };

      if (!isRetryableStatus(resp.status) || attempt === maxAttempts) {
        return lastResult;
      }
    } catch (err) {
      clearTimeout(timer);
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      logger.error(
        { attempt, isTimeout, category: message.category },
        isTimeout ? 'Brevo email request timed out' : 'Brevo email network exception'
      );
      lastResult = {
        delivered: false,
        provider: 'brevo',
        errorCode: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
        note: isTimeout ? 'Brevo request timed out.' : 'Email provider network failure.',
      };
      if (attempt === maxAttempts) {
        return lastResult;
      }
    }

    await sleep(retryBaseDelayMs * Math.pow(2, attempt - 1));
  }

  return lastResult;
}
