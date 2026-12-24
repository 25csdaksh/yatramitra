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
  Notification,
  Payment,
  Refund,
} from '../models/index.js';
import { createAtomicBooking, releaseBookingInventory } from '../services/bookingService.js';
import {
  createPaymentOrder,
  generateDemoPaymentProof,
  verifyPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../services/paymentProvider.js';
import { generateBookingInvoicePdf } from '../services/pdfService.js';
import { sendTransactionalEmail } from '../services/emailProvider.js';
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
    const existing = await Booking.findById(req.params.id).lean();
    if (!existing) throw Errors.notFound('Booking not found.');
    const isAdmin = req.auth!.role === 'admin' || req.auth!.role === 'super_admin';
    if (String(existing.userId) !== req.auth!.userId && !isAdmin) {
      throw Errors.forbidden('You cannot cancel another user’s booking.');
    }

    const wasPaid = existing.paymentStatus === 'captured';
    const nextStatus = wasPaid ? 'refund_pending' : 'cancelled';

    // Atomic state transition prevents concurrent double-cancellation / double-refund
    const booking = await Booking.findOneAndUpdate(
      {
        _id: existing._id,
        status: { $nin: ['cancelled', 'refund_pending', 'refunded'] },
      },
      {
        $set: {
          cancellationReason: req.body.reason,
          cancelledAt: new Date(),
          status: nextStatus,
          ...(wasPaid ? { refundStatus: 'requested' } : {}),
        },
      },
      { new: true }
    );

    if (!booking) {
      throw Errors.conflict('This booking has already been cancelled.');
    }

    await releaseBookingInventory(booking);

    let refund = null;
    if (wasPaid) {
      const payment = await Payment.findOne({ bookingId: booking._id, status: 'captured' }).sort({ createdAt: -1 });
      if (payment) {
        const refundablePaise = Math.round(payment.amountPaise * 0.85); // 15% cancellation fee demo policy
        refund = await Refund.create({
          bookingId: booking._id,
          paymentId: payment._id,
          userId: booking.userId,
          amountPaise: refundablePaise,
          reason: req.body.reason,
          status: 'requested',
        });
      }
    }

    await Notification.create({
      userId: booking.userId,
      title: `Booking ${booking.bookingReference} cancelled`,
      message: wasPaid
        ? 'Your cancellation is complete and a refund request has been initiated (85% demo policy).'
        : 'Your pending reservation has been cancelled and inventory released.',
      type: 'refund',
      link: '/dashboard/bookings',
    });

    sendSuccess(res, { booking, refund }, { message: 'Booking cancelled successfully.' });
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
      if (booking.status === 'cancelled') {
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
        amountPaise: booking.pricing.totalAmountPaise, // Strictly server-side total!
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

// Demo checkout signed proof generator (strictly disabled when real Razorpay is active)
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
    const payment = await Payment.findOne({ bookingId, providerOrderId, userId: req.auth!.userId });
    if (!payment) throw Errors.notFound('Payment order not found.');

    // Idempotent check
    if (payment.status === 'captured') {
      const booking = await Booking.findById(bookingId).lean();
      sendSuccess(res, { payment, booking }, { message: 'Payment already verified.' });
      return;
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) throw Errors.notFound('Booking not found.');

    if (payment.provider === 'demo' && simulateOutcome === 'failure') {
      payment.status = 'failed';
      payment.failureReason = 'Simulated payment decline in demo mode';
      await payment.save();
      booking.paymentStatus = 'failed';
      booking.status = 'failed';
      await booking.save();
      await releaseBookingInventory(booking);
      sendSuccess(res, { payment, booking }, { message: 'Payment marked as failed (demo simulation).' });
      return;
    }

    const valid = verifyPaymentSignature({
      provider: payment.provider,
      providerOrderId,
      providerPaymentId,
      providerSignature,
    });

    if (!valid) {
      payment.status = 'failed';
      payment.failureReason = 'Invalid cryptographic payment signature';
      await payment.save();
      throw Errors.badRequest('Payment signature verification failed.');
    }

    // Atomic state transition prevents concurrent duplicate capture notifications
    const capturedPayment = await Payment.findOneAndUpdate(
      { _id: payment._id, status: { $ne: 'captured' } },
      {
        $set: {
          providerPaymentId,
          providerSignature,
          status: 'captured',
          verifiedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!capturedPayment) {
      const existingBooking = await Booking.findById(bookingId).lean();
      sendSuccess(res, { payment, booking: existingBooking }, { message: 'Payment already verified.' });
      return;
    }

    booking.paymentStatus = 'captured';
    booking.status = 'confirmed';
    booking.confirmedAt = new Date();
    await booking.save();

    await Notification.create({
      userId: booking.userId,
      title: `Booking confirmed · ${booking.bookingReference}`,
      message: `${booking.itemSnapshot.title} is confirmed (${booking.itemSnapshot.isDemoInventory ? 'DEMO mode' : 'Verified'}).`,
      type: 'payment',
      link: '/dashboard/bookings',
    });

    await sendTransactionalEmail({
      to: booking.contactEmail,
      subject: `Yatra Mitra Booking ${booking.bookingReference} Confirmed`,
      html: `<p>Your booking <strong>${booking.bookingReference}</strong> (${booking.itemSnapshot.title}) has been confirmed.</p>`,
    });

    sendSuccess(res, { payment, booking }, { message: 'Payment verified and booking confirmed!' });
  } catch (err) {
    next(err);
  }
});

// Razorpay webhook endpoint (HMAC validated, idempotent)
bookingsRouter.post('/payments/webhooks/razorpay', async (req, res, next) => {
  try {
    const signature = String(req.headers['x-razorpay-signature'] ?? '');
    const rawBody = JSON.stringify(req.body ?? {});
    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      throw Errors.forbidden('Invalid webhook signature.');
    }

    const eventId = String(req.headers['x-razorpay-event-id'] ?? '');
    if (eventId) {
      const seen = await IdempotencyKey.findOne({ key: eventId, scope: 'razorpay_webhook' });
      if (seen) {
        res.status(200).json({ received: true, duplicate: true });
        return;
      }
      await IdempotencyKey.create({
        key: eventId,
        scope: 'razorpay_webhook',
        statusCode: 200,
        responseBody: { received: true },
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });
    }

    const event = req.body?.event as string | undefined;
    const orderId = req.body?.payload?.payment?.entity?.order_id as string | undefined;
    const payId = req.body?.payload?.payment?.entity?.id as string | undefined;

    if (event === 'payment.captured' && orderId) {
      const payment = await Payment.findOne({ providerOrderId: orderId });
      if (payment && payment.status !== 'captured') {
        payment.status = 'captured';
        payment.providerPaymentId = payId;
        payment.verifiedAt = new Date();
        await payment.save();
        await Booking.updateOne(
          { _id: payment.bookingId },
          { $set: { paymentStatus: 'captured', status: 'confirmed', confirmedAt: new Date() } }
        );
      }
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
      .lean();
    sendSuccess(res, refunds);
  } catch (err) {
    next(err);
  }
});
