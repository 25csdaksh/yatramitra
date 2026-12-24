import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { Booking, Flight, IdempotencyKey, Payment, Refund } from '../models/index.js';
import { runSeed } from '../scripts/seed.js';
import { buildTrustedFrontendUrl, sendTransactionalEmail } from '../services/emailProvider.js';
import {
  bookingCancellationTemplate,
  bookingConfirmationTemplate,
  emailVerificationTemplate,
  passwordResetTemplate,
  paymentConfirmationTemplate,
  refundNotificationTemplate,
  supportTicketAckTemplate,
  welcomeEmailTemplate,
} from '../services/emailTemplates.js';

const app = createApp();

describe('Phase 05 — Brevo Transactional Email Integration (Mocked HTTP)', () => {
  const originalProvider = env.EMAIL_PROVIDER;
  const originalApiKey = env.BREVO_API_KEY;
  const originalFetch = globalThis.fetch;

  beforeAll(async () => {
    await connectDatabase();
    await runSeed();
  });

  afterEach(() => {
    env.EMAIL_PROVIDER = originalProvider;
    env.BREVO_API_KEY = originalApiKey;
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('1. Demo mode logs locally without Brevo credentials and does not call fetch', async () => {
    env.EMAIL_PROVIDER = 'demo';
    env.BREVO_API_KEY = '';
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const result = await sendTransactionalEmail({
      to: 'demo-user@example.com',
      subject: 'Demo Test Email',
      html: '<p>Hello Demo</p>',
      text: 'Hello Demo',
      category: 'test_demo',
    });

    expect(result.delivered).toBe(false);
    expect(result.provider).toBe('demo');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('2. Brevo mode fails clearly when BREVO_API_KEY is missing or an SMTP key is supplied', async () => {
    env.EMAIL_PROVIDER = 'brevo';
    env.BREVO_API_KEY = '';

    const missingResult = await sendTransactionalEmail({
      to: 'user@example.com',
      subject: 'Missing Key',
      html: '<p>Hi</p>',
    });
    expect(missingResult.delivered).toBe(false);
    expect(missingResult.provider).toBe('brevo');
    expect(missingResult.errorCode).toBe('MISSING_CREDENTIALS');

    env.BREVO_API_KEY = 'xsmtpsib-fake-smtp-key';
    const smtpKeyResult = await sendTransactionalEmail({
      to: 'user@example.com',
      subject: 'SMTP Key Rejected',
      html: '<p>Hi</p>',
    });
    expect(smtpKeyResult.delivered).toBe(false);
    expect(smtpKeyResult.provider).toBe('brevo');
    expect(smtpKeyResult.errorCode).toBe('INVALID_KEY_TYPE');
  });

  it('3. Dispatches Brevo REST API v3 email with verified sender, HTML, plain text, and messageId', async () => {
    env.EMAIL_PROVIDER = 'brevo';
    env.BREVO_API_KEY = 'xkeysib-test-mock-key-12345';

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ messageId: '<msg-brevo-001@smtp-relay.mailin.fr>' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await sendTransactionalEmail({
      to: 'traveller@example.com',
      subject: 'Booking Confirmed',
      html: '<p>Your booking is confirmed.</p>',
      text: 'Your booking is confirmed.',
      category: 'booking_confirmation',
    });

    expect(result.delivered).toBe(true);
    expect(result.provider).toBe('brevo');
    expect(result.messageId).toBe('<msg-brevo-001@smtp-relay.mailin.fr>');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init.method).toBe('POST');
    expect(init.headers['api-key']).toBe('xkeysib-test-mock-key-12345');
    const body = JSON.parse(init.body as string);
    expect(body.sender.email).toBe(env.EMAIL_FROM_ADDRESS);
    expect(body.to).toEqual([{ email: 'traveller@example.com' }]);
    expect(body.htmlContent).toContain('Your booking is confirmed.');
    expect(body.textContent).toBe('Your booking is confirmed.');
    expect(body.tags).toEqual(['booking_confirmation']);
  });

  it('4. Handles invalid credentials (401) without retrying, and retries transient 429 & 5xx errors', async () => {
    env.EMAIL_PROVIDER = 'brevo';
    env.BREVO_API_KEY = 'xkeysib-invalid-key';

    const authFailMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Key not found' }), { status: 401 })
    );
    globalThis.fetch = authFailMock as unknown as typeof fetch;

    const authRes = await sendTransactionalEmail({
      to: 'user@example.com',
      subject: 'Auth Error',
      html: '<p>Test</p>',
      maxAttempts: 3,
      retryBaseDelayMs: 1,
    });
    expect(authRes.delivered).toBe(false);
    expect(authRes.errorCode).toBe('AUTH_ERROR');
    expect(authRes.statusCode).toBe(401);
    expect(authFailMock).toHaveBeenCalledTimes(1);

    // 429 rate limit followed by 201 success on retry
    const rateLimitThenOk = vi
      .fn()
      .mockResolvedValueOnce(new Response('Too Many Requests', { status: 429 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ messageId: '<retry-ok>' }), { status: 201 }));
    globalThis.fetch = rateLimitThenOk as unknown as typeof fetch;

    const retryRes = await sendTransactionalEmail({
      to: 'user@example.com',
      subject: 'Rate Limit Retry',
      html: '<p>Test</p>',
      maxAttempts: 3,
      retryBaseDelayMs: 1,
    });
    expect(retryRes.delivered).toBe(true);
    expect(retryRes.messageId).toBe('<retry-ok>');
    expect(rateLimitThenOk).toHaveBeenCalledTimes(2);

    // Persistent 503 server error exhausts retries
    const serverErrMock = vi.fn().mockResolvedValue(new Response('Service Unavailable', { status: 503 }));
    globalThis.fetch = serverErrMock as unknown as typeof fetch;

    const errRes = await sendTransactionalEmail({
      to: 'user@example.com',
      subject: 'Server Error',
      html: '<p>Test</p>',
      maxAttempts: 3,
      retryBaseDelayMs: 1,
    });
    expect(errRes.delivered).toBe(false);
    expect(errRes.errorCode).toBe('SERVER_ERROR');
    expect(errRes.statusCode).toBe(503);
    expect(serverErrMock).toHaveBeenCalledTimes(3);
  });

  it('5. Handles request timeouts cleanly via AbortController', async () => {
    env.EMAIL_PROVIDER = 'brevo';
    env.BREVO_API_KEY = 'xkeysib-timeout-key';

    const abortMock = vi.fn().mockImplementation((_url, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('The operation was aborted.');
          err.name = 'AbortError';
          reject(err);
        });
      });
    });
    globalThis.fetch = abortMock as unknown as typeof fetch;

    const res = await sendTransactionalEmail({
      to: 'user@example.com',
      subject: 'Timeout Test',
      html: '<p>Timeout</p>',
      timeoutMs: 15,
      maxAttempts: 2,
      retryBaseDelayMs: 1,
    });

    expect(res.delivered).toBe(false);
    expect(res.errorCode).toBe('TIMEOUT');
    expect(abortMock).toHaveBeenCalledTimes(2);
  });

  it('6. Rejects email header injection and invalid email addresses, and builds trusted frontend URLs', async () => {
    env.EMAIL_PROVIDER = 'brevo';
    env.BREVO_API_KEY = 'xkeysib-test-key';
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const injSubject = await sendTransactionalEmail({
      to: 'user@example.com',
      subject: 'Hello\r\nBcc: attacker@evil.com',
      html: '<p>Hi</p>',
    });
    expect(injSubject.delivered).toBe(false);
    expect(injSubject.errorCode).toBe('INVALID_HEADER');

    const invalidTo = await sendTransactionalEmail({
      to: 'not-an-email',
      subject: 'Valid Subject',
      html: '<p>Hi</p>',
    });
    expect(invalidTo.delivered).toBe(false);
    expect(invalidTo.errorCode).toBe('INVALID_RECIPIENT');
    expect(fetchSpy).not.toHaveBeenCalled();

    const trustedUrl = buildTrustedFrontendUrl('/verify-email', { token: 'abc123' });
    expect(trustedUrl).toContain('/verify-email?token=abc123');
    expect(trustedUrl.startsWith('http://') || trustedUrl.startsWith('https://')).toBe(true);
  });

  it('7. Enforces idempotency so duplicate email dispatches do not call Brevo twice', async () => {
    env.EMAIL_PROVIDER = 'brevo';
    env.BREVO_API_KEY = 'xkeysib-test-key';
    await IdempotencyKey.deleteMany({ scope: 'email_dispatch', key: 'idem-email-test-1' });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ messageId: '<idem-msg-1>' }), { status: 201 })
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const first = await sendTransactionalEmail({
      to: 'idem@example.com',
      subject: 'Idempotent Receipt',
      html: '<p>Paid</p>',
      idempotencyKey: 'idem-email-test-1',
    });
    const second = await sendTransactionalEmail({
      to: 'idem@example.com',
      subject: 'Idempotent Receipt',
      html: '<p>Paid</p>',
      idempotencyKey: 'idem-email-test-1',
    });

    expect(first.delivered).toBe(true);
    expect(second.duplicate).toBe(true);
    expect(second.delivered).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('8. Renders all 8 Yatra Mitra branded templates and escapes HTML injection', () => {
    const welcome = welcomeEmailTemplate({
      fullName: '<script>alert(1)</script>Aarav',
      dashboardUrl: 'http://localhost:5173/dashboard',
      plannerUrl: 'http://localhost:5173/trip-planner',
    });
    const verify = emailVerificationTemplate({
      fullName: 'Aarav',
      verifyUrl: 'http://localhost:5173/verify-email?token=tok123',
    });
    const reset = passwordResetTemplate({
      fullName: 'Aarav',
      resetUrl: 'http://localhost:5173/reset-password?token=rst123',
    });
    const booking = bookingConfirmationTemplate({
      fullName: 'Aarav',
      bookingReference: 'YM-TEST-01',
      title: 'IndiGo 6E-202',
      bookingType: 'flight',
      origin: 'Delhi',
      destination: 'Goa',
      travelDate: '2027-02-15',
      quantity: 1,
      totalAmountPaise: 540000,
      isDemoInventory: true,
      bookingsUrl: 'http://localhost:5173/dashboard/bookings',
    });
    const payment = paymentConfirmationTemplate({
      fullName: 'Aarav',
      bookingReference: 'YM-TEST-01',
      title: 'IndiGo 6E-202',
      amountPaise: 540000,
      provider: 'demo',
      providerOrderId: 'order_123',
      providerPaymentId: 'pay_123',
      bookingsUrl: 'http://localhost:5173/dashboard/payments',
    });
    const cancel = bookingCancellationTemplate({
      fullName: 'Aarav',
      bookingReference: 'YM-TEST-01',
      title: 'IndiGo 6E-202',
      travelDate: '2027-02-15',
      reason: 'Schedule change',
      refundInitiated: true,
      refundAmountPaise: 459000,
      bookingsUrl: 'http://localhost:5173/dashboard/bookings',
    });
    const refund = refundNotificationTemplate({
      fullName: 'Aarav',
      bookingReference: 'YM-TEST-01',
      amountPaise: 459000,
      status: 'completed',
      providerRefundId: 'rfnd_123',
      paymentsUrl: 'http://localhost:5173/dashboard/payments',
    });
    const support = supportTicketAckTemplate({
      fullName: 'Aarav',
      ticketNumber: 'SUP-123456',
      subject: 'Invoice Question',
      category: 'booking',
      priority: 'medium',
      supportUrl: 'http://localhost:5173/dashboard/support',
    });

    expect(welcome.html).not.toContain('<script>');
    expect(welcome.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    for (const tpl of [welcome, verify, reset, booking, payment, cancel, refund, support]) {
      expect(tpl.html).toContain('#123B2A');
      expect(tpl.html).toContain('#F8F2E8');
      expect(tpl.html).toContain('#D99B39');
      expect(tpl.text.length).toBeGreaterThan(20);
      expect(tpl.subject.length).toBeGreaterThan(5);
    }
  });

  it('9. Preserves committed booking, payment, and cancellation transactions even when Brevo fails (500)', async () => {
    env.EMAIL_PROVIDER = 'brevo';
    env.BREVO_API_KEY = 'xkeysib-test-key';

    const failingBrevoMock = vi.fn().mockResolvedValue(new Response('Internal Server Error', { status: 500 }));
    globalThis.fetch = failingBrevoMock as unknown as typeof fetch;

    const regRes = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Email Fail Resilient User',
      email: 'resilient-email@example.com',
      password: 'Strong@Password123',
    });
    expect(regRes.status).toBe(201);
    const token = regRes.body.data.accessToken as string;

    const flight = await Flight.findOne().lean();
    expect(flight).toBeTruthy();

    const bookRes = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        bookingType: 'flight',
        itemId: String(flight!._id),
        travelDate: '2027-03-10',
        quantity: 1,
        contactEmail: 'resilient-email@example.com',
        contactPhone: '9876543210',
        passengers: [{ fullName: 'Resilient User', age: 29, gender: 'male' }],
      });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.data.booking._id as string;

    const orderRes = await request(app)
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ bookingId });
    expect(orderRes.status).toBe(201);

    const authPayRes = await request(app)
      .post('/api/v1/payments/demo/authorize')
      .set('Authorization', `Bearer ${token}`)
      .send({ providerOrderId: orderRes.body.data.order.providerOrderId });
    expect(authPayRes.status).toBe(200);

    const verifyRes = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({
        bookingId,
        providerOrderId: orderRes.body.data.order.providerOrderId,
        providerPaymentId: authPayRes.body.data.providerPaymentId,
        providerSignature: authPayRes.body.data.providerSignature,
      });
    expect(verifyRes.status).toBe(200);

    const confirmedBooking = await Booking.findById(bookingId).lean();
    const capturedPayment = await Payment.findOne({ bookingId }).lean();
    expect(confirmedBooking?.status).toBe('confirmed');
    expect(capturedPayment?.status).toBe('captured');

    const cancelRes = await request(app)
      .post(`/api/v1/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Testing resilience when email API fails' });
    expect(cancelRes.status).toBe(200);

    const cancelledBooking = await Booking.findById(bookingId).lean();
    const refund = await Refund.findOne({ bookingId }).lean();
    expect(cancelledBooking?.status).toBe('refund_pending');
    expect(refund?.status).toBe('requested');

    const supportRes = await request(app)
      .post('/api/v1/support')
      .set('Authorization', `Bearer ${token}`)
      .send({
        subject: 'Help with refund',
        category: 'refund',
        priority: 'medium',
        message: 'Checking support acknowledgement resilience.',
      });
    expect(supportRes.status).toBe(201);
  }, 30000);
});
