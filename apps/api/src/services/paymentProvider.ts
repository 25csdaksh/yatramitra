import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { createHmacSignature, timingSafeEqualHex } from '../utils/crypto.js';
import { Errors } from '../utils/errors.js';

export interface CreateOrderResult {
  provider: 'demo' | 'razorpay';
  providerOrderId: string;
  amountPaise: number;
  currency: 'INR';
  keyId: string;
  demoSignatureHint?: string; // Only populated in explicit demo mode so test checkout can verify through HMAC flow
}

export async function createPaymentOrder(params: {
  bookingReference: string;
  amountPaise: number;
}): Promise<CreateOrderResult> {
  if (env.PAYMENT_PROVIDER === 'razorpay' && env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) {
    const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
    const resp = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: params.amountPaise,
        currency: 'INR',
        receipt: params.bookingReference,
        payment_capture: 1,
      }),
    });

    if (!resp.ok) {
      const txt = await resp.text();
      throw Errors.internal(`Razorpay order creation failed: ${txt.slice(0, 200)}`);
    }
    const order = (await resp.json()) as { id: string; amount: number; currency: 'INR' };
    return {
      provider: 'razorpay',
      providerOrderId: order.id,
      amountPaise: order.amount,
      currency: order.currency,
      keyId: env.RAZORPAY_KEY_ID,
    };
  }

  // Demo mode order (strictly signed with server CSRF_SECRET HMAC so client cannot forge arbitrary confirmations)
  const providerOrderId = `order_demo_${crypto.randomBytes(6).toString('hex')}`;
  return {
    provider: 'demo',
    providerOrderId,
    amountPaise: params.amountPaise,
    currency: 'INR',
    keyId: 'demo_test_mode',
  };
}

export function generateDemoPaymentProof(providerOrderId: string): {
  providerPaymentId: string;
  providerSignature: string;
} {
  const providerPaymentId = `pay_demo_${crypto.randomBytes(6).toString('hex')}`;
  const providerSignature = createHmacSignature(`${providerOrderId}|${providerPaymentId}`, env.CSRF_SECRET);
  return { providerPaymentId, providerSignature };
}

export function verifyPaymentSignature(params: {
  provider: 'demo' | 'razorpay';
  providerOrderId: string;
  providerPaymentId: string;
  providerSignature: string;
}): boolean {
  const secret =
    params.provider === 'razorpay' ? env.RAZORPAY_KEY_SECRET : env.CSRF_SECRET;
  if (!secret) return false;
  const expected = createHmacSignature(`${params.providerOrderId}|${params.providerPaymentId}`, secret);
  return timingSafeEqualHex(expected, params.providerSignature);
}

export function verifyRazorpayWebhookSignature(rawBody: string, signatureHeader: string): boolean {
  if (!env.RAZORPAY_WEBHOOK_SECRET || !signatureHeader) return false;
  const expected = createHmacSignature(rawBody, env.RAZORPAY_WEBHOOK_SECRET);
  return timingSafeEqualHex(expected, signatureHeader);
}
