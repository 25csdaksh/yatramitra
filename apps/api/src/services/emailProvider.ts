import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface EmailSendResult {
  delivered: boolean;
  provider: 'brevo' | 'demo';
  messageId?: string;
  note?: string;
}

export async function sendTransactionalEmail(message: EmailMessage): Promise<EmailSendResult> {
  if (env.EMAIL_PROVIDER === 'brevo' && env.BREVO_API_KEY) {
    try {
      const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': env.BREVO_API_KEY,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { name: env.EMAIL_FROM_NAME, email: env.EMAIL_FROM_ADDRESS },
          to: [{ email: message.to }],
          subject: message.subject,
          htmlContent: message.html,
          textContent: message.text,
        }),
      });
      if (!resp.ok) {
        const body = await resp.text();
        logger.error({ status: resp.status, body }, 'Brevo email API failed');
        return { delivered: false, provider: 'brevo', note: `Brevo HTTP ${resp.status}` };
      }
      const data = (await resp.json()) as { messageId?: string };
      return { delivered: true, provider: 'brevo', messageId: data.messageId };
    } catch (err) {
      logger.error({ err }, 'Brevo email send exception');
      return { delivered: false, provider: 'brevo', note: 'Email provider network failure' };
    }
  }

  logger.info(
    { to: message.to, subject: message.subject, provider: 'demo' },
    '[DEMO EMAIL ADAPTER] Email logged locally (configure BREVO_API_KEY for live delivery)'
  );
  return {
    delivered: false,
    provider: 'demo',
    note: 'Logged in demo mode; no external email dispatched.',
  };
}
