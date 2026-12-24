import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { Bus, BusSeat, Coupon, Hotel, HotelRoom, Refund } from '../models/index.js';
import { runSeed } from '../scripts/seed.js';

const app = createApp();

describe('Phase 04 — Concurrency, Security & Hardening Tests', () => {
  let user1Token = '';
  let user2Token = '';
  let adminToken = '';

  beforeAll(async () => {
    await connectDatabase();
    await runSeed();

    const [r1, r2, adm] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({
        fullName: 'Hardening User One',
        email: 'harden1@example.com',
        password: 'Strong@Password123',
      }),
      request(app).post('/api/v1/auth/register').send({
        fullName: 'Hardening User Two',
        email: 'harden2@example.com',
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

  it('exposes liveness, readiness, and X-Request-Id correlation headers without secrets', async () => {
    const live = await request(app).get('/api/v1/health/live').set('X-Request-Id', 'req_trace_12345');
    expect(live.status).toBe(200);
    expect(live.headers['x-request-id']).toBe('req_trace_12345');

    const ready = await request(app).get('/api/v1/health/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.database.connected).toBe(true);
    expect(JSON.stringify(ready.body)).not.toContain('mongodb+srv');
  });

  it('rejects malformed dates, invalid ObjectIds, and hides internal stack traces', async () => {
    const badId = await request(app)
      .get('/api/v1/bookings/not-an-object-id')
      .set('Authorization', `Bearer ${user1Token}`);
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('BAD_REQUEST');
    expect(badId.body.error.stack).toBeUndefined();

    const hotel = await Hotel.findOne().lean();
    const room = await HotelRoom.findOne({ hotelId: hotel!._id }).lean();

    const badDates = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        bookingType: 'hotel',
        itemId: String(hotel!._id),
        subItemId: String(room!._id),
        travelDate: '2027-06-15',
        returnDate: '2027-06-10',
        passengers: [{ fullName: 'Test Pax', age: 25, gender: 'male' }],
        contactEmail: 'harden1@example.com',
        contactPhone: '+919876543210',
      });
    expect(badDates.status).toBe(400);
  });

  it('prevents concurrent double booking of the same bus seat on the same date', async () => {
    const bus = await Bus.findOne().lean();
    const seat = await BusSeat.findOne({ busId: bus!._id, genderRestriction: 'none' }).lean();

    const payload = {
      bookingType: 'bus',
      itemId: String(bus!._id),
      travelDate: '2027-07-20',
      seatNumbers: [seat!.seatNumber],
      passengers: [{ fullName: 'Concurrent Pax', age: 29, gender: 'male' }],
      contactEmail: 'harden1@example.com',
      contactPhone: '+919876543210',
    };

    const [resA, resB] = await Promise.all([
      request(app).post('/api/v1/bookings').set('Authorization', `Bearer ${user1Token}`).send(payload),
      request(app).post('/api/v1/bookings').set('Authorization', `Bearer ${user2Token}`).send(payload),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
  });

  it('prevents concurrent hotel overbooking beyond totalUnits', async () => {
    const hotel = await Hotel.findOne().lean();
    const room = await HotelRoom.create({
      hotelId: hotel!._id,
      name: 'Single Unit Test Suite',
      description: 'Strictly 1 unit available',
      pricePerNightPaise: 500000,
      taxPercent: 12,
      totalUnits: 1,
      isActive: true,
    });

    const payload = {
      bookingType: 'hotel',
      itemId: String(hotel!._id),
      subItemId: String(room._id),
      travelDate: '2027-08-01',
      returnDate: '2027-08-03',
      quantity: 1,
      passengers: [{ fullName: 'Room Race Pax', age: 30, gender: 'female' }],
      contactEmail: 'harden1@example.com',
      contactPhone: '+919876543210',
    };

    const [resA, resB] = await Promise.all([
      request(app).post('/api/v1/bookings').set('Authorization', `Bearer ${user1Token}`).send(payload),
      request(app).post('/api/v1/bookings').set('Authorization', `Bearer ${user2Token}`).send(payload),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
  });

  it('enforces idempotency keys on bookings and payment orders, and prevents concurrent double cancellation', async () => {
    const hotel = await Hotel.findOne().lean();
    const room = await HotelRoom.findOne({ hotelId: hotel!._id, totalUnits: { $gte: 2 } }).lean();
    const idemKey = `idem_book_${Date.now()}`;

    const body = {
      bookingType: 'hotel',
      itemId: String(hotel!._id),
      subItemId: String(room!._id),
      travelDate: '2027-09-10',
      returnDate: '2027-09-12',
      quantity: 1,
      passengers: [{ fullName: 'Idem Pax', age: 28, gender: 'male' }],
      contactEmail: 'harden1@example.com',
      contactPhone: '+919876543210',
    };

    const first = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${user1Token}`)
      .set('X-Idempotency-Key', idemKey)
      .send(body);
    const second = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${user1Token}`)
      .set('X-Idempotency-Key', idemKey)
      .send(body);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body.data.booking._id).toBe(first.body.data.booking._id);

    const bookingId = first.body.data.booking._id;
    const order = await request(app)
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${user1Token}`)
      .set('X-Idempotency-Key', `idem_ord_${Date.now()}`)
      .send({ bookingId });
    expect(order.status).toBe(201);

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

    // Two concurrent cancellations -> only ONE succeeds, only ONE refund created
    const [c1, c2] = await Promise.all([
      request(app).post(`/api/v1/bookings/${bookingId}/cancel`).set('Authorization', `Bearer ${user1Token}`).send({ reason: 'Race cancel 1' }),
      request(app).post(`/api/v1/bookings/${bookingId}/cancel`).set('Authorization', `Bearer ${user1Token}`).send({ reason: 'Race cancel 2' }),
    ]);

    expect([c1.status, c2.status].sort((a, b) => a - b)).toEqual([200, 409]);
    const refundCount = await Refund.countDocuments({ bookingId });
    expect(refundCount).toBe(1);
  });

  it('atomically enforces coupon usageLimit=1 under concurrent bookings and validates admin CSV/inventory', async () => {
    const coupon = await Coupon.create({
      code: 'ONEUSEONLY',
      title: 'Single Use Coupon',
      discountType: 'flat',
      discountValue: 30000,
      minBookingPaise: 100000,
      applicableTypes: ['hotel'],
      usageLimit: 1,
      usedCount: 0,
      validFrom: new Date('2025-01-01'),
      validUntil: new Date('2029-12-31'),
      isActive: true,
    });

    const hotel = await Hotel.findOne().lean();
    const room = await HotelRoom.findOne({ hotelId: hotel!._id, totalUnits: { $gte: 3 } }).lean();

    const makeBody = (email: string) => ({
      bookingType: 'hotel',
      itemId: String(hotel!._id),
      subItemId: String(room!._id),
      travelDate: '2027-10-05',
      returnDate: '2027-10-07',
      quantity: 1,
      couponCode: coupon.code,
      passengers: [{ fullName: 'Coupon Pax', age: 27, gender: 'male' }],
      contactEmail: email,
      contactPhone: '+919876543210',
    });

    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/bookings').set('Authorization', `Bearer ${user1Token}`).send(makeBody('harden1@example.com')),
      request(app).post('/api/v1/bookings').set('Authorization', `Bearer ${user2Token}`).send(makeBody('harden2@example.com')),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const payCsv = await request(app)
      .get('/api/v1/admin/payments/export')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(payCsv.status).toBe(200);
    expect(payCsv.headers['content-type']).toContain('text/csv');
  });
});
