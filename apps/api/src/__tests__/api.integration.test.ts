import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { runSeed } from '../scripts/seed.js';
import { Bus, BusSeat, Hotel, HotelRoom } from '../models/index.js';

const app = createApp();

describe('Yatra Mitra API — Complete Integration Suite', () => {
  let customerToken = '';
  let customer2Token = '';
  let adminToken = '';
  let verificationToken = '';

  beforeAll(async () => {
    process.env.USE_MEMORY_DB = 'true';
    await connectDatabase();
    await runSeed();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('serves health check and OpenAPI JSON spec', async () => {
    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.success).toBe(true);
    expect(health.body.currency).toBe('INR');
    expect(health.body.database.connected).toBe(true);

    const spec = await request(app).get('/api/docs.json');
    expect(spec.status).toBe(200);
    expect(spec.body.openapi).toBe('3.0.3');
  });

  it('enforces strong password validation and handles full auth flow', async () => {
    const weak = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Weak User',
      email: 'weak@example.com',
      password: 'password',
    });
    expect(weak.status).toBe(400);

    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Diya Mehta',
      email: 'diya@example.com',
      password: 'Strong@Password123',
      phone: '+919876543210',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.data.accessToken).toBeTruthy();
    customerToken = reg.body.data.accessToken;
    verificationToken = reg.body.data.demoVerificationToken;

    // Duplicate email rejected
    const dup = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Diya Copy',
      email: 'diya@example.com',
      password: 'Strong@Password123',
    });
    expect(dup.status).toBe(409);

    // Email verification works
    const verify = await request(app).post('/api/v1/auth/verify-email').send({ token: verificationToken });
    expect(verify.status).toBe(200);

    // Register second customer for ownership isolation test
    const reg2 = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Karan Shah',
      email: 'karan@example.com',
      password: 'Strong@Password123',
    });
    customer2Token = reg2.body.data.accessToken;

    // Admin login
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: env.SEED_ADMIN_EMAIL,
      password: env.SEED_ADMIN_PASSWORD,
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.accessToken;
  });

  it('enforces RBAC on admin endpoints', async () => {
    const unauth = await request(app).get('/api/v1/admin/analytics');
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(forbidden.status).toBe(403);

    const ok = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ok.status).toBe(200);
    expect(ok.body.data.kpis.totalUsers).toBeGreaterThanOrEqual(4);
  });

  it('returns seeded destinations, flights, hotels, trains, buses, cabs & packages', async () => {
    const [dests, flights, hotels, trains, buses, cabs, pkgs] = await Promise.all([
      request(app).get('/api/v1/destinations?isPopular=true'),
      request(app).get('/api/v1/flights'),
      request(app).get('/api/v1/hotels'),
      request(app).get('/api/v1/trains'),
      request(app).get('/api/v1/buses'),
      request(app).get('/api/v1/cabs?pickupCity=Ahmedabad&distanceKm=200'),
      request(app).get('/api/v1/packages'),
    ]);
    expect(dests.body.data.length).toBe(8);
    expect(flights.body.data.length).toBeGreaterThanOrEqual(10);
    expect(hotels.body.data.length).toBeGreaterThanOrEqual(8);
    expect(trains.body.data.length).toBeGreaterThanOrEqual(6);
    expect(buses.body.data.length).toBeGreaterThanOrEqual(5);
    expect(cabs.body.data.length).toBeGreaterThanOrEqual(4);
    expect(pkgs.body.data.length).toBeGreaterThanOrEqual(8);
  });

  it('prevents bus female-only violation & duplicate seat reservation', async () => {
    const bus = await Bus.findOne().lean();
    expect(bus).toBeTruthy();
    const femaleSeat = await BusSeat.findOne({ busId: bus!._id, genderRestriction: 'female_only' }).lean();
    expect(femaleSeat).toBeTruthy();

    // Male attempting to book female-only seat -> 400
    const badGender = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        bookingType: 'bus',
        itemId: String(bus!._id),
        travelDate: '2027-02-10',
        seatNumbers: [femaleSeat!.seatNumber],
        passengers: [{ fullName: 'Rahul Test', age: 27, gender: 'male' }],
        contactEmail: 'diya@example.com',
        contactPhone: '+919876543210',
      });
    expect(badGender.status).toBe(400);

    // Female booking succeeds -> 201
    const goodBook = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        bookingType: 'bus',
        itemId: String(bus!._id),
        travelDate: '2027-02-10',
        seatNumbers: [femaleSeat!.seatNumber],
        passengers: [{ fullName: 'Diya Mehta', age: 26, gender: 'female' }],
        contactEmail: 'diya@example.com',
        contactPhone: '+919876543210',
      });
    expect(goodBook.status).toBe(201);

    // Second booking for exact same seat & date -> 409 conflict!
    const dupSeat = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${customer2Token}`)
      .send({
        bookingType: 'bus',
        itemId: String(bus!._id),
        travelDate: '2027-02-10',
        seatNumbers: [femaleSeat!.seatNumber],
        passengers: [{ fullName: 'Priya Test', age: 25, gender: 'female' }],
        contactEmail: 'karan@example.com',
        contactPhone: '+919876543211',
      });
    expect(dupSeat.status).toBe(409);
  });

  it('completes hotel booking -> server-side pricing -> HMAC payment -> PDF invoice -> ownership block -> cancellation refund', async () => {
    const hotel = await Hotel.findOne().lean();
    const room = await HotelRoom.findOne({ hotelId: hotel!._id }).lean();

    // Send bogus totalAmountPaise to ensure server ignores client prices
    const created = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        bookingType: 'hotel',
        itemId: String(hotel!._id),
        subItemId: String(room!._id),
        travelDate: '2027-03-01',
        returnDate: '2027-03-03',
        quantity: 1,
        couponCode: 'FIRSTTRIP10',
        passengers: [{ fullName: 'Diya Mehta', age: 26, gender: 'female' }],
        contactEmail: 'diya@example.com',
        contactPhone: '+919876543210',
        pricing: { totalAmountPaise: 100 }, // Attempted tampering
      });
    expect(created.status).toBe(201);
    const bookingId = created.body.data.booking._id;
    const serverTotal = created.body.data.booking.pricing.totalAmountPaise;
    expect(serverTotal).toBeGreaterThan(room!.pricePerNightPaise); // Tampered 100 ignored!
    expect(created.body.data.booking.pricing.discountPaise).toBeGreaterThan(0);

    // Other customer cannot access this booking
    const leak = await request(app)
      .get(`/api/v1/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${customer2Token}`);
    expect(leak.status).toBe(403);

    // Create payment order & verify signature
    const order = await request(app)
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ bookingId });
    expect(order.status).toBe(201);
    const orderId = order.body.data.order.providerOrderId;

    // Invalid signature must fail
    const badVerify = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        bookingId,
        providerOrderId: orderId,
        providerPaymentId: 'pay_fake_123',
        providerSignature: 'invalid_hex_signature',
      });
    expect(badVerify.status).toBe(400);

    // Authorize signed demo proof & confirm
    const proof = await request(app)
      .post('/api/v1/payments/demo/authorize')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ providerOrderId: orderId });
    expect(proof.status).toBe(200);

    const verified = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        bookingId,
        providerOrderId: orderId,
        providerPaymentId: proof.body.data.providerPaymentId,
        providerSignature: proof.body.data.providerSignature,
        simulateOutcome: 'success',
      });
    expect(verified.status).toBe(200);
    expect(verified.body.data.booking.status).toBe('confirmed');

    // PDF Invoice generation
    const pdf = await request(app)
      .get(`/api/v1/bookings/${bookingId}/invoice`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');

    // Cancel booking -> refund request initiated
    const cancel = await request(app)
      .post(`/api/v1/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Rescheduling dates to next month' });
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.booking.status).toBe('refund_pending');
    expect(cancel.body.data.refund.amountPaise).toBeGreaterThan(0);

    // Admin bookings CSV export
    const csv = await request(app)
      .get('/api/v1/admin/bookings/export')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text).toContain('YM-');
  });

  it('flags unrealistic trip planner budgets, saves trip, edits day & exports PDF', async () => {
    const plan = await request(app)
      .post('/api/v1/trips/plan')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        startingCity: 'Ahmedabad',
        destination: 'Kashmir',
        scope: 'domestic',
        startDate: '2027-04-12',
        days: 6,
        travellers: 4,
        totalBudgetRupees: 4000,
        travelStyle: 'luxury',
        transportPreference: 'flight',
        accommodationPreference: 'resort',
        foodPreference: 'jain',
        activitiesPreference: ['nature'],
      });
    expect(plan.status).toBe(201);
    expect(plan.body.data.trip.feasibility.isRealistic).toBe(false);
    expect(plan.body.data.trip.feasibility.status).toBe('unrealistic');
    expect(plan.body.data.trip.feasibility.alternatives.length).toBeGreaterThan(0);

    const tripId = plan.body.data.trip._id;
    const edit = await request(app)
      .patch(`/api/v1/trips/${tripId}/itinerary/day`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        dayNumber: 1,
        title: 'Easy Dal Lake Evening',
        morning: 'Arrive Srinagar and rest.',
      });
    expect(edit.status).toBe(200);
    expect(edit.body.data.days[0].title).toBe('Easy Dal Lake Evening');

    const pdf = await request(app)
      .get(`/api/v1/trips/${tripId}/pdf`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
  });
});
