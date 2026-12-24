import { Router } from 'express';
import { z } from 'zod';
import {
  cancelBookingSchema,
  createBookingSchema,
  paymentVerifySchema,
} from '@yatra-mitra/shared';
import { env } from '../config/env.js';
import { authenticate } from '../middleware/auth.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import {
  Booking,
  BookingPassenger,
  IdempotencyKey,
  Payment,
  Refund,
} from '../models/index.js';
import { createAtomicBooking } from '../services/bookingService.js';
import {
  createPaymentOrder,
  generateDemoPaymentProof,
  verifyRazorpayWebhookSignature,
} from '../services/paymentProvider.js';
import { cancelBookingTransactionally, confirmPaymentAndBooking } from '../services/paymentService.js';
import { generateBookingInvoicePdf } from '../services/pdfService.js';
import { Errors } from '../utils/errors.js';
import { buildPaginationMeta, sendSuccess } from '../utils/response.js';

export const bookingsRouter = Router();

// --- Bookings ---
bookingsRouter.post('/bookings', authenticate, validate({ body: createBookingSchema }), async (req, res, next) => {
  try {
    const idempotencyHeader = req.headers['x-idempotency-key'];
    const idemKey = typeof idempotencyHeader === 'string' && idempotencyHeader.length >= 8 ? idempotencyHeader : null;

    if (idemKey) {
      const existing = await IdempotencyKey.findOne({ key: idemKey, scope: `booking:${req.auth!.userId}` }).lean();
      if (existing) {
        res.status(existing.statusCode).json(existing.responseBody);
        return;
      }
    }

    const booking = await createAtomicBooking(req.auth!.userId, req.body);
    const passengers = await BookingPassenger.find({ bookingId: booking._id }).lean();

    const responseBody = {
      success: true,
      message: 'Booking reserved. Complete payment to confirm.',
      data: { booking, passengers },
      demoMode: env.DEMO_MODE,
    };

    if (idemKey) {
      await IdempotencyKey.create({
        key: idemKey,
        scope: `booking:${req.auth!.userId}`,
        statusCode: 201,
        responseBody,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      }).catch(() => {});
    }

    res.status(201).json(responseBody);
  } catch (err) {
    next(err);
  }
});

bookingsRouter.get('/bookings', authenticate, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 12)));
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const scope = typeof req.query.scope === 'string' ? req.query.scope : undefined;

    const filter: Record<string, unknown> = { userId: req.auth!.userId };
    if (status) filter.status = status;
    if (scope === 'upcoming') {
      filter.status = { $in: ['confirmed', 'pending_payment'] };
    } else if (scope === 'cancelled') {
      filter.status = { $in: ['cancelled', 'refund_pending', 'refunded'] };
    } else if (scope === 'past') {
      filter.status = 'completed';
    }

    const [items, total] = await Promise.all([
      Booking.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Booking.countDocuments(filter),
    ]);

    sendSuccess(res, items, { meta: buildPaginationMeta(page, limit, total) });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.get('/bookings/:id', authenticate, validateObjectId('id'), async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id).lean();
    if (!booking) throw Errors.notFound('Booking not found.');
    const isAdmin = req.auth!.role === 'admin' || req.auth!.role === 'super_admin';
    if (String(booking.userId) !== req.auth!.userId && !isAdmin) {
      throw Errors.forbidden('You do not have access to this booking.');
    }

    const [passengers, payments, refunds] = await Promise.all([
      BookingPassenger.find({ bookingId: booking._id }).lean(),
      Payment.find({ bookingId: booking._id }).sort({ createdAt: -1 }).lean(),
      Refund.find({ bookingId: booking._id }).sort({ createdAt: -1 }).lean(),
    ]);

    sendSuccess(res, { booking, passengers, payments, refunds });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.get('/bookings/:id/invoice', authenticate, validateObjectId('id'), async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) throw Errors.notFound('Booking not found.');
    const isAdmin = req.auth!.role === 'admin' || req.auth!.role === 'super_admin';
    if (String(booking.userId) !== req.auth!.userId && !isAdmin) {
      throw Errors.forbidden('You do not have access to this invoice.');
    }
    const passengers = await BookingPassenger.find({ bookingId: booking._id });
    const pdfBuffer = await generateBookingInvoicePdf(booking, passengers);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="YatraMitra-${booking.bookingReference}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

bookingsRouter.post('/bookings/:id/cancel', authenticate, validateObjectId('id'), validate({ body: cancelBookingSchema }), async (req, res, next) => {
  try {
    const isAdmin = req.auth!.role === 'admin' || req.auth!.role === 'super_admin';
    const result = await cancelBookingTransactionally({
      bookingId: String(req.params.id),
      actorUserId: req.auth!.userId,
      isAdmin,
      reason: req.body.reason,
    });
    sendSuccess(res, result, { message: 'Booking cancelled successfully.' });
  } catch (err) {
    next(err);
  }
});

// --- Payments ---
bookingsRouter.post(
  '/payments/orders',
  authenticate,
  validate({ body: z.object({ bookingId: z.string().min(1) }) }),
  async (req, res, next) => {
    try {
      const booking = await Booking.findById(req.body.bookingId);
      if (!booking) throw Errors.notFound('Booking not found.');
      if (String(booking.userId) !== req.auth!.userId) {
        throw Errors.forbidden('Cannot initiate payment for another user’s booking.');
      }
      if (booking.paymentStatus === 'captured' || booking.status === 'confirmed') {
        throw Errors.conflict('This booking is already paid and confirmed.');
      }
      if (['cancelled', 'refund_pending', 'refunded'].includes(booking.status)) {
        throw Errors.conflict('Cannot pay for a cancelled booking.');
      }

      const idempotencyHeader = req.headers['x-idempotency-key'];
      const idemKey = typeof idempotencyHeader === 'string' && idempotencyHeader.length >= 8 ? idempotencyHeader : null;

      if (idemKey) {
        const existingOrder = await IdempotencyKey.findOne({ key: idemKey, scope: `payment_order:${req.auth!.userId}` }).lean();
        if (existingOrder) {
          res.status(existingOrder.statusCode).json(existingOrder.responseBody);
          return;
        }
      }

      const order = await createPaymentOrder({
        bookingReference: booking.bookingReference,
        amountPaise: booking.pricing.totalAmountPaise,
      });

      const payment = await Payment.create({
        bookingId: booking._id,
        userId: booking.userId,
        provider: order.provider,
        providerOrderId: order.providerOrderId,
        amountPaise: booking.pricing.totalAmountPaise,
        currency: 'INR',
        status: 'created',
      });

      const responseBody = {
        success: true,
        data: { order, paymentId: String(payment._id) },
        demoMode: env.DEMO_MODE,
      };

      if (idemKey) {
        await IdempotencyKey.create({
          key: idemKey,
          scope: `payment_order:${req.auth!.userId}`,
          statusCode: 201,
          responseBody,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        }).catch(() => {});
      }

      res.status(201).json(responseBody);
    } catch (err) {
      next(err);
    }
  }
);

bookingsRouter.post(
  '/payments/demo/authorize',
  authenticate,
  validate({ body: z.object({ providerOrderId: z.string().min(1) }) }),
  async (req, res, next) => {
    try {
      if (env.PAYMENT_PROVIDER !== 'demo' || !env.DEMO_MODE) {
        throw Errors.forbidden('Demo payment authorization is disabled in live payment mode.');
      }
      const payment = await Payment.findOne({ providerOrderId: req.body.providerOrderId, userId: req.auth!.userId });
      if (!payment || payment.provider !== 'demo') {
        throw Errors.notFound('Demo payment order not found.');
      }
      const proof = generateDemoPaymentProof(payment.providerOrderId);
      sendSuccess(res, proof, { demoMode: true });
    } catch (err) {
      next(err);
    }
  }
);

bookingsRouter.post('/payments/verify', authenticate, validate({ body: paymentVerifySchema }), async (req, res, next) => {
  try {
    const { bookingId, providerOrderId, providerPaymentId, providerSignature, simulateOutcome } = req.body;
    const result = await confirmPaymentAndBooking({
      bookingId,
      userId: req.auth!.userId,
      providerOrderId,
      providerPaymentId,
      providerSignature,
      simulateOutcome,
    });

    const msg = result.alreadyCaptured
      ? 'Payment already verified.'
      : result.booking.status === 'failed'
        ? 'Payment marked as failed (demo simulation).'
        : 'Payment verified and booking confirmed!';

    sendSuccess(res, { payment: result.payment, booking: result.booking }, { message: msg });
  } catch (err) {
    next(err);
  }
});

// Razorpay webhook endpoint (raw-body HMAC validated, idempotent, uses shared transactional confirmPaymentAndBooking)
bookingsRouter.post('/payments/webhooks/razorpay', async (req, res, next) => {
  try {
    const signature = String(req.headers['x-razorpay-signature'] ?? '');
    const rawBuf = (req as typeof req & { rawBody?: Buffer }).rawBody;
    const rawBody = rawBuf ? rawBuf.toString('utf8') : JSON.stringify(req.body ?? {});
    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      throw Errors.forbidden('Invalid webhook signature.');
    }

    const eventId = String(req.headers['x-razorpay-event-id'] ?? '');
    if (eventId) {
      const seen = await IdempotencyKey.findOne({ key: eventId, scope: 'razorpay_webhook' }).lean();
      if (seen) {
        res.status(200).json({ received: true, duplicate: true });
        return;
      }
    }

    const event = req.body?.event as string | undefined;
    const orderId = req.body?.payload?.payment?.entity?.order_id as string | undefined;
    const payId = req.body?.payload?.payment?.entity?.id as string | undefined;

    if (event === 'payment.captured' && orderId && payId) {
      await confirmPaymentAndBooking({
        providerOrderId: orderId,
        providerPaymentId: payId,
        skipSignatureCheck: true,
      });
    }

    if (eventId) {
      await IdempotencyKey.create({
        key: eventId,
        scope: 'razorpay_webhook',
        statusCode: 200,
        responseBody: { received: true },
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      }).catch(() => {});
    }

    res.status(200).json({ received: true });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.get('/payments', authenticate, async (req, res, next) => {
  try {
    const payments = await Payment.find({ userId: req.auth!.userId })
      .populate('bookingId', 'bookingReference itemSnapshot.title status')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    sendSuccess(res, payments);
  } catch (err) {
    next(err);
  }
});

bookingsRouter.get('/refunds', authenticate, async (req, res, next) => {
  try {
    const refunds = await Refund.find({ userId: req.auth!.userId })
      .populate('bookingId', 'bookingReference itemSnapshot.title')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    sendSuccess(res, refunds);
  } catch (err) {
    next(err);
  }
});
