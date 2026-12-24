import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase, runInTransaction, supportsTransactions } from '../config/db.js';
import { env } from '../config/env.js';
import { Booking, BookingPassenger, BusSeat, Coupon, Flight, Hotel, HotelRoom, Payment, Refund } from '../models/index.js';
import { runSeed } from '../scripts/seed.js';

const app = createApp();

describe('Phase 04.1 — MongoDB Transactions, Consistency, Recovery & Index Verification', () => {
  let user1Token = '';
  let user2Token = '';
  let adminToken = '';

  beforeAll(async () => {
    await connectDatabase();
    await runSeed();

    const [r1, r2, adm] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({
        fullName: 'Tx User One',
        email: 'tx1@example.com',
        password: 'Strong@Password123',
      }),
      request(app).post('/api/v1/auth/register').send({
        fullName: 'Tx User Two',
        email: 'tx2@example.com',
        password: 'Strong@Password123',
      }),
      request(app).post('/api/v1/auth/login').send({
        email: env.SEED_ADMIN_EMAIL,
        password: env.SEED_ADMIN_PASSWORD,
      }),
    ]);
    user1Token = r1.body.data.accessToken;
    user2Token = r2.body.data.accessToken;
    adminToken = adm.body.data.accessToken;
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('verifies isolated replica-set MongoDB supports ACID transactions', async () => {
    const ok = await supportsTransactions();
    expect(ok).toBe(true);
  });

  it('rejects impossible calendar dates (Feb 30, Apr 31) and invalid formats', async () => {
    const hotel = await Hotel.findOne().lean();
    const room = await HotelRoom.findOne({ hotelId: hotel!._id }).lean();

    for (const badDate of ['2027-02-30', '2027-04-31', '2027-13-01', 'not-a-date']) {
      const res = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({
          bookingType: 'hotel',
          itemId: String(hotel!._id),
          subItemId: String(room!._id),
          travelDate: badDate,
          passengers: [{ fullName: 'Calendar Pax', age: 28, gender: 'male' }],
          contactEmail: 'tx1@example.com',
          contactPhone: '+919876543210',
        });
      expect(res.status).toBe(400);
    }
  });

  it('rolls back inventory & coupon reservation atomically when transaction aborts mid-booking', async () => {
    const flight = await Flight.findOne().lean();
    const initialSeats = flight!.fareOptions[0].seatsAvailable;

    const coupon = await Coupon.create({
      code: 'TXABORTTEST',
      title: 'Tx Rollback Coupon',
      discountType: 'flat',
      discountValue: 20000,
      minBookingPaise: 50000,
      applicableTypes: ['flight'],
      usageLimit: 5,
      usedCount: 0,
      validFrom: new Date('2025-01-01'),
      validUntil: new Date('2029-12-31'),
      isActive: true,
    });

    // Spy on BookingPassenger.insertMany to simulate a mid-transaction crash/failure AFTER inventory & coupon update
    const spy = vi.spyOn(BookingPassenger, 'insertMany').mockRejectedValueOnce(new Error('Simulated mid-transaction crash'));

    const res = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        bookingType: 'flight',
        itemId: String(flight!._id),
        subItemId: flight!.fareOptions[0].code,
        travelDate: '2027-11-12',
        couponCode: coupon.code,
        passengers: [{ fullName: 'Crash Pax', age: 28, gender: 'male' }],
        contactEmail: 'tx1@example.com',
        contactPhone: '+919876543210',
      });

    spy.mockRestore();
    expect(res.status).toBe(500);

    // Verify MongoDB transaction rolled back BOTH flight seats AND coupon usedCount AND created 0 bookings!
    const afterFlight = await Flight.findById(flight!._id).lean();
    const afterCoupon = await Coupon.findById(coupon._id).lean();
    const leakedBookings = await Booking.countDocuments({ 'pricing.couponCode': coupon.code });

    expect(afterFlight!.fareOptions[0].seatsAvailable).toBe(initialSeats);
    expect(afterCoupon!.usedCount).toBe(0);
    expect(leakedBookings).toBe(0);
  });

  it('rolls back cancellation state & inventory release if refund creation fails mid-transaction', async () => {
    const hotel = await Hotel.findOne().lean();
    const room = await HotelRoom.findOne({ hotelId: hotel!._id }).lean();

    const created = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        bookingType: 'hotel',
        itemId: String(hotel!._id),
        subItemId: String(room!._id),
        travelDate: '2027-12-01',
        returnDate: '2027-12-03',
        quantity: 1,
        passengers: [{ fullName: 'Cancel Rollback', age: 29, gender: 'female' }],
        contactEmail: 'tx1@example.com',
        contactPhone: '+919876543210',
      });
    const bookingId = created.body.data.booking._id;

    const order = await request(app)
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ bookingId });
    const proof = await request(app)
      .post('/api/v1/payments/demo/authorize')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ providerOrderId: order.body.data.order.providerOrderId });
    await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        bookingId,
        providerOrderId: order.body.data.order.providerOrderId,
        providerPaymentId: proof.body.data.providerPaymentId,
        providerSignature: proof.body.data.providerSignature,
        simulateOutcome: 'success',
      });

    // Simulate Refund.create failing mid-cancellation transaction
    const refundSpy = vi.spyOn(Refund, 'create').mockRejectedValueOnce(new Error('Simulated refund write failure'));

    const cancelFail = await request(app)
      .post(`/api/v1/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ reason: 'Testing rollback' });

    refundSpy.mockRestore();
    expect(cancelFail.status).toBe(500);

    // Booking must STILL be 'confirmed' (not half-cancelled!)
    const unchanged = await Booking.findById(bookingId).lean();
    expect(unchanged!.status).toBe('confirmed');

    // Retry cancellation cleanly -> succeeds atomically!
    const retryCancel = await request(app)
      .post(`/api/v1/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ reason: 'Retrying after transient failure' });
    expect(retryCancel.status).toBe(200);
    expect(retryCancel.body.data.booking.status).toBe('refund_pending');
  });

  it('rejects invalid payment state transitions (failed/refunded -> captured) and handles duplicate verification', async () => {
    const hotel = await Hotel.findOne().lean();
    const room = await HotelRoom.findOne({ hotelId: hotel!._id }).lean();

    const created = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        bookingType: 'hotel',
        itemId: String(hotel!._id),
        subItemId: String(room!._id),
        travelDate: '2028-01-05',
        returnDate: '2028-01-07',
        quantity: 1,
        passengers: [{ fullName: 'Pay State Pax', age: 25, gender: 'male' }],
        contactEmail: 'tx1@example.com',
        contactPhone: '+919876543210',
      });
    const bookingId = created.body.data.booking._id;

    const order = await request(app)
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ bookingId });
    const orderId = order.body.data.order.providerOrderId;
    const proof = await request(app)
      .post('/api/v1/payments/demo/authorize')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ providerOrderId: orderId });

    // Simulate payment failure
    const failed = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        bookingId,
        providerOrderId: orderId,
        providerPaymentId: proof.body.data.providerPaymentId,
        providerSignature: proof.body.data.providerSignature,
        simulateOutcome: 'failure',
      });
    expect(failed.status).toBe(200);
    expect(failed.body.data.payment.status).toBe('failed');

    // Attempting to capture a FAILED payment must be rejected (409)
    const replayCapture = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        bookingId,
        providerOrderId: orderId,
        providerPaymentId: proof.body.data.providerPaymentId,
        providerSignature: proof.body.data.providerSignature,
        simulateOutcome: 'success',
      });
    expect(replayCapture.status).toBe(409);
  });

  it('rejects unknown fields in strict admin inventory schema & verifies IXSCAN via explain("executionStats")', async () => {
    const badAdminPayload = await request(app)
      .post('/api/v1/admin/inventory/coupons')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'STRICTCHECK',
        title: 'Strict Check',
        discountType: 'flat',
        discountValue: 10000,
        validFrom: '2026-01-01',
        validUntil: '2028-01-01',
        unexpectedAdminInjection: true,
      });
    expect(badAdminPayload.status).toBe(400);

    // Cross-user booking access blocked
    const ownBookings = await Booking.find().limit(1).lean();
    if (ownBookings[0]) {
      const otherAttempt = await request(app)
        .get(`/api/v1/bookings/${String(ownBookings[0]._id)}`)
        .set('Authorization', `Bearer ${user2Token}`);
      expect([403, 404]).toContain(otherAttempt.status);
    }

    // Verify explain("executionStats") uses IXSCAN on high-traffic indexed queries
    const bookingExplain = await Booking.find({ userId: ownBookings[0]?.userId })
      .sort({ createdAt: -1 })
      .limit(12)
      .explain('executionStats');
    const busSeatExplain = await BusSeat.find({ busId: ownBookings[0]?.itemId }).explain('executionStats');
    const paymentExplain = await Payment.find({ providerOrderId: 'nonexistent' }).explain('executionStats');

    expect(JSON.stringify(bookingExplain)).toContain('IXSCAN');
    expect(JSON.stringify(busSeatExplain)).toContain('IXSCAN');
    expect(JSON.stringify(paymentExplain)).toContain('IXSCAN');

    // Direct runInTransaction sanity check
    const txVal = await runInTransaction(async () => 'tx_ok');
    expect(txVal).toBe('tx_ok');
  });

  it('verifies Razorpay webhook raw-body HMAC signature, idempotency, and invalid state rejection', async () => {
    const prevSecret = env.RAZORPAY_WEBHOOK_SECRET;
    env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret_12345';

    try {
      const hotel = await Hotel.findOne().lean();
      const room = await HotelRoom.findOne({ hotelId: hotel!._id }).lean();

      const created = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({
          bookingType: 'hotel',
          itemId: String(hotel!._id),
          subItemId: String(room!._id),
          travelDate: '2028-02-10',
          returnDate: '2028-02-12',
          quantity: 1,
          passengers: [{ fullName: 'Webhook Pax', age: 29, gender: 'male' }],
          contactEmail: 'tx1@example.com',
          contactPhone: '+919876543210',
        });
      const bookingId = created.body.data.booking._id;

      const order = await request(app)
        .post('/api/v1/payments/orders')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ bookingId });
      const orderId = order.body.data.order.providerOrderId;

      const rawPayload = JSON.stringify({
        event: 'payment.captured',
        payload: { payment: { entity: { id: 'pay_wh_001', order_id: orderId } } },
      });
      const validSig = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(rawPayload).digest('hex');

      // Invalid signature rejected
      const badWh = await request(app)
        .post('/api/v1/payments/webhooks/razorpay')
        .set('Content-Type', 'application/json')
        .set('x-razorpay-signature', 'bad_sig')
        .set('x-razorpay-event-id', 'evt_bad_1')
        .send(rawPayload);
      expect(badWh.status).toBe(403);

      // Valid signature captures payment & confirms booking
      const okWh = await request(app)
        .post('/api/v1/payments/webhooks/razorpay')
        .set('Content-Type', 'application/json')
        .set('x-razorpay-signature', validSig)
        .set('x-razorpay-event-id', 'evt_ok_1')
        .send(rawPayload);
      expect(okWh.status).toBe(200);
      expect(okWh.body.duplicate).toBeUndefined();

      const updatedBooking = await Booking.findById(bookingId).lean();
      expect(updatedBooking!.status).toBe('confirmed');

      // Duplicate webhook event is idempotent
      const dupWh = await request(app)
        .post('/api/v1/payments/webhooks/razorpay')
        .set('Content-Type', 'application/json')
        .set('x-razorpay-signature', validSig)
        .set('x-razorpay-event-id', 'evt_ok_1')
        .send(rawPayload);
      expect(dupWh.status).toBe(200);
      expect(dupWh.body.duplicate).toBe(true);
    } finally {
      env.RAZORPAY_WEBHOOK_SECRET = prevSecret;
    }
  });
});
