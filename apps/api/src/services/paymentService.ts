import { runInTransaction } from '../config/db.js';
import {
  Booking,
  Coupon,
  Notification,
  Payment,
  Refund,
  User,
  type IBooking,
  type IPayment,
  type IRefund,
} from '../models/index.js';
import { Errors } from '../utils/errors.js';
import { releaseBookingInventory } from './bookingService.js';
import { buildTrustedFrontendUrl, sendTransactionalEmail } from './emailProvider.js';
import {
  bookingCancellationTemplate,
  bookingConfirmationTemplate,
  paymentConfirmationTemplate,
} from './emailTemplates.js';
import { verifyPaymentSignature } from './paymentProvider.js';

const CAPTURABLE_PAYMENT_STATES = new Set(['created', 'authorized']);

export async function confirmPaymentAndBooking(params: {
  bookingId?: string;
  userId?: string;
  providerOrderId: string;
  providerPaymentId: string;
  providerSignature?: string;
  skipSignatureCheck?: boolean; // Only true when already verified by webhook HMAC
  simulateOutcome?: 'success' | 'failure';
}): Promise<{ payment: IPayment; booking: IBooking; alreadyCaptured: boolean }> {
  const result = await runInTransaction(async (session) => {
    const paymentQuery: Record<string, unknown> = { providerOrderId: params.providerOrderId };
    if (params.bookingId) paymentQuery.bookingId = params.bookingId;
    if (params.userId) paymentQuery.userId = params.userId;

    const payment = await Payment.findOne(paymentQuery).session(session);
    if (!payment) throw Errors.notFound('Payment order not found.');

    const booking = await Booking.findById(payment.bookingId).session(session);
    if (!booking) throw Errors.notFound('Booking not found.');

    // Idempotent return if already captured
    if (payment.status === 'captured') {
      return { payment, booking, alreadyCaptured: true };
    }

    // Strict payment state machine check
    if (!CAPTURABLE_PAYMENT_STATES.has(payment.status)) {
      throw Errors.conflict(`Payment cannot be captured from "${payment.status}" state.`);
    }

    if (payment.amountPaise !== booking.pricing.totalAmountPaise || payment.currency !== 'INR') {
      throw Errors.conflict('Payment amount or currency mismatch detected.');
    }

    if (['cancelled', 'refund_pending', 'refunded'].includes(booking.status)) {
      throw Errors.conflict('Cannot confirm payment for a cancelled booking.');
    }

    if (payment.provider === 'demo' && params.simulateOutcome === 'failure') {
      const failedPayment = await Payment.findOneAndUpdate(
        { _id: payment._id, status: { $in: ['created', 'authorized'] } },
        { $set: { status: 'failed', failureReason: 'Simulated payment decline in demo mode' } },
        { new: true, session }
      );
      if (!failedPayment) throw Errors.conflict('Payment state changed concurrently.');

      const failedBooking = await Booking.findOneAndUpdate(
        { _id: booking._id },
        { $set: { paymentStatus: 'failed', status: 'failed' } },
        { new: true, session }
      );
      await releaseBookingInventory(booking, session);
      if (booking.pricing.couponCode) {
        await Coupon.updateOne(
          { code: booking.pricing.couponCode, usedCount: { $gt: 0 } },
          { $inc: { usedCount: -1 } },
          { session }
        );
      }
      return { payment: failedPayment, booking: failedBooking!, alreadyCaptured: false };
    }

    if (!params.skipSignatureCheck) {
      const valid = verifyPaymentSignature({
        provider: payment.provider,
        providerOrderId: params.providerOrderId,
        providerPaymentId: params.providerPaymentId,
        providerSignature: params.providerSignature ?? '',
      });
      if (!valid) {
        await Payment.updateOne(
          { _id: payment._id, status: { $in: ['created', 'authorized'] } },
          { $set: { status: 'failed', failureReason: 'Invalid cryptographic payment signature' } },
          { session }
        );
        throw Errors.badRequest('Payment signature verification failed.');
      }
    }

    const capturedPayment = await Payment.findOneAndUpdate(
      { _id: payment._id, status: { $in: ['created', 'authorized'] } },
      {
        $set: {
          providerPaymentId: params.providerPaymentId,
          ...(params.providerSignature ? { providerSignature: params.providerSignature } : {}),
          status: 'captured',
          verifiedAt: new Date(),
        },
      },
      { new: true, session }
    );

    if (!capturedPayment) {
      const refreshedPayment = await Payment.findById(payment._id).session(session);
      const refreshedBooking = await Booking.findById(booking._id).session(session);
      return { payment: refreshedPayment!, booking: refreshedBooking!, alreadyCaptured: true };
    }

    const confirmedBooking = await Booking.findOneAndUpdate(
      { _id: booking._id },
      { $set: { paymentStatus: 'captured', status: 'confirmed', confirmedAt: new Date() } },
      { new: true, session }
    );

    await Notification.create(
      [
        {
          userId: booking.userId,
          title: `Booking confirmed · ${booking.bookingReference}`,
          message: `${booking.itemSnapshot.title} is confirmed (${booking.itemSnapshot.isDemoInventory ? 'DEMO mode' : 'Verified'}).`,
          type: 'payment',
          link: '/dashboard/bookings',
        },
      ],
      { session }
    );

    return { payment: capturedPayment, booking: confirmedBooking!, alreadyCaptured: false };
  });

  if (!result.alreadyCaptured && result.booking.status === 'confirmed') {
    try {
      const userDoc = await User.findById(result.booking.userId).select('fullName').lean();
      const fullName = userDoc?.fullName || 'Traveller';
      const bookingsUrl = buildTrustedFrontendUrl('/dashboard/bookings');

      const bookingTpl = bookingConfirmationTemplate({
        fullName,
        bookingReference: result.booking.bookingReference,
        title: result.booking.itemSnapshot.title,
        bookingType: result.booking.bookingType,
        origin: result.booking.itemSnapshot.origin,
        destination: result.booking.itemSnapshot.destination,
        travelDate: result.booking.travelDate,
        returnDate: result.booking.returnDate,
        quantity: result.booking.quantity,
        totalAmountPaise: result.booking.pricing.totalAmountPaise,
        isDemoInventory: result.booking.itemSnapshot.isDemoInventory,
        bookingsUrl,
      });

      const paymentTpl = paymentConfirmationTemplate({
        fullName,
        bookingReference: result.booking.bookingReference,
        title: result.booking.itemSnapshot.title,
        amountPaise: result.payment.amountPaise,
        provider: result.payment.provider,
        providerOrderId: result.payment.providerOrderId,
        providerPaymentId: result.payment.providerPaymentId,
        bookingsUrl: buildTrustedFrontendUrl('/dashboard/payments'),
      });

      await Promise.allSettled([
        sendTransactionalEmail({
          to: result.booking.contactEmail,
          ...bookingTpl,
          idempotencyKey: `booking-confirmed:${result.booking._id}`,
        }),
        sendTransactionalEmail({
          to: result.booking.contactEmail,
          ...paymentTpl,
          idempotencyKey: `payment-confirmed:${result.payment._id}`,
        }),
      ]);
    } catch {
      // Never fail or reverse a committed booking/payment if email dispatch fails
    }
  }

  return result;
}

export async function cancelBookingTransactionally(params: {
  bookingId: string;
  actorUserId: string;
  isAdmin: boolean;
  reason: string;
}): Promise<{ booking: IBooking; refund: IRefund | null }> {
  const outcome = await runInTransaction(async (session) => {
    const existing = await Booking.findById(params.bookingId).session(session);
    if (!existing) throw Errors.notFound('Booking not found.');

    if (String(existing.userId) !== params.actorUserId && !params.isAdmin) {
      throw Errors.forbidden('You cannot cancel another user’s booking.');
    }

    const wasPaid = existing.paymentStatus === 'captured';
    const nextStatus = wasPaid ? 'refund_pending' : 'cancelled';

    const booking = await Booking.findOneAndUpdate(
      {
        _id: existing._id,
        status: { $nin: ['cancelled', 'refund_pending', 'refunded'] },
      },
      {
        $set: {
          cancellationReason: params.reason,
          cancelledAt: new Date(),
          status: nextStatus,
          ...(wasPaid ? { refundStatus: 'requested' } : {}),
        },
      },
      { new: true, session }
    );

    if (!booking) {
      throw Errors.conflict('This booking has already been cancelled.');
    }

    await releaseBookingInventory(booking, session);

    if (booking.pricing.couponCode) {
      await Coupon.updateOne(
        { code: booking.pricing.couponCode, usedCount: { $gt: 0 } },
        { $inc: { usedCount: -1 } },
        { session }
      );
    }

    let refund: IRefund | null = null;
    if (wasPaid) {
      const payment = await Payment.findOne({ bookingId: booking._id, status: 'captured' })
        .sort({ createdAt: -1 })
        .session(session);
      if (payment) {
        const refundablePaise = Math.round(payment.amountPaise * 0.85);
        const [createdRefund] = await Refund.create(
          [
            {
              bookingId: booking._id,
              paymentId: payment._id,
              userId: booking.userId,
              amountPaise: refundablePaise,
              reason: params.reason,
              status: 'requested',
            },
          ],
          { session }
        );
        refund = createdRefund;
      }
    }

    await Notification.create(
      [
        {
          userId: booking.userId,
          title: `Booking ${booking.bookingReference} cancelled`,
          message: wasPaid
            ? 'Your cancellation is complete and a refund request has been initiated (85% demo policy).'
            : 'Your pending reservation has been cancelled and inventory released.',
          type: 'refund',
          link: '/dashboard/bookings',
        },
      ],
      { session }
    );

    return { booking, refund };
  });

  try {
    const userDoc = await User.findById(outcome.booking.userId).select('fullName').lean();
    const cancelTpl = bookingCancellationTemplate({
      fullName: userDoc?.fullName || 'Traveller',
      bookingReference: outcome.booking.bookingReference,
      title: outcome.booking.itemSnapshot.title,
      travelDate: outcome.booking.travelDate,
      reason: params.reason,
      refundInitiated: Boolean(outcome.refund),
      refundAmountPaise: outcome.refund?.amountPaise,
      bookingsUrl: buildTrustedFrontendUrl('/dashboard/bookings'),
    });
    await sendTransactionalEmail({
      to: outcome.booking.contactEmail,
      ...cancelTpl,
      idempotencyKey: `booking-cancelled:${outcome.booking._id}`,
    });
  } catch {
    // Never reverse a committed cancellation if email dispatch fails
  }

  return outcome;
}
