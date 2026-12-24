import { Router } from 'express';
import type { Model } from 'mongoose';
import { z } from 'zod';
import {
  adminUpdateBookingSchema,
  createCouponSchema,
  rupeesToPaise,
  updateSupportTicketSchema,
} from '@yatra-mitra/shared';
import { runInTransaction } from '../config/db.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { recordAuditLog } from '../middleware/audit.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import {
  AuditLog,
  Booking,
  Bus,
  Cab,
  Coupon,
  Destination,
  Flight,
  HolidayPackage,
  Hotel,
  Notification,
  Payment,
  Refund,
  Review,
  SiteContent,
  SupportTicket,
  SystemSetting,
  Train,
  User,
} from '../models/index.js';
import { Errors } from '../utils/errors.js';
import { buildPaginationMeta, csvCell, escapeRegex, sendSuccess } from '../utils/response.js';
import { buildTrustedFrontendUrl, sendTransactionalEmail } from '../services/emailProvider.js';
import { refundNotificationTemplate } from '../services/emailTemplates.js';

export const adminRouter = Router();

const INVENTORY_SCHEMAS: Record<string, z.ZodObject<z.ZodRawShape>> = {
  destinations: z
    .object({
      slug: z.string().trim().min(2).max(80),
      name: z.string().trim().min(2).max(100),
      state: z.string().trim().min(2).max(80),
      country: z.string().trim().max(80).default('India'),
      region: z.string().trim().min(2).max(80),
      tagline: z.string().trim().min(5).max(200),
      description: z.string().trim().min(10).max(2000),
      imageUrl: z.string().trim().min(1),
      vibes: z.array(z.string()).default([]),
      isPopular: z.boolean().default(false),
      bestTimeToVisit: z.string().trim().min(2).max(80),
      idealDurationDays: z.number().int().min(1).max(21),
      startingBudgetPaise: z.number().int().min(0),
      averageDailyCostPaise: z.number().int().min(0),
      coordinates: z.object({ lat: z.number(), lng: z.number() }),
      isActive: z.boolean().default(true),
    })
    .strict(),
  flights: z
    .object({
      flightNumber: z.string().trim().min(2).max(20),
      airline: z.string().trim().min(2).max(80),
      airlineCode: z.string().trim().min(2).max(10),
      originCode: z.string().trim().min(2).max(10),
      originCity: z.string().trim().min(2).max(80),
      destinationCode: z.string().trim().min(2).max(10),
      destinationCity: z.string().trim().min(2).max(80),
      departureTime: z.string().trim().min(4).max(10),
      arrivalTime: z.string().trim().min(4).max(10),
      durationMinutes: z.number().int().min(15),
      stops: z.number().int().min(0).default(0),
      isActive: z.boolean().default(true),
    })
    .strict(),
  hotels: z
    .object({
      slug: z.string().trim().min(2).max(100),
      name: z.string().trim().min(2).max(120),
      destinationSlug: z.string().trim().min(2).max(80),
      city: z.string().trim().min(2).max(80),
      state: z.string().trim().min(2).max(80),
      address: z.string().trim().min(4).max(200),
      propertyType: z.enum(['hotel', 'resort', 'boutique', 'homestay', 'heritage', 'hostel']).default('hotel'),
      starRating: z.number().int().min(1).max(5),
      description: z.string().trim().min(10).max(2000),
      images: z.array(z.string()).min(1),
      amenities: z.array(z.string()).default([]),
      cancellationPolicy: z.string().trim().min(5).max(300),
      coordinates: z.object({ lat: z.number(), lng: z.number() }),
      startingPricePaise: z.number().int().min(0),
      isActive: z.boolean().default(true),
    })
    .strict(),
  trains: z
    .object({
      trainNumber: z.string().trim().min(3).max(20),
      trainName: z.string().trim().min(2).max(100),
      originCode: z.string().trim().min(2).max(10),
      originCity: z.string().trim().min(2).max(80),
      destinationCode: z.string().trim().min(2).max(10),
      destinationCity: z.string().trim().min(2).max(80),
      departureTime: z.string().trim().min(4).max(10),
      arrivalTime: z.string().trim().min(4).max(10),
      durationMinutes: z.number().int().min(15),
      isActive: z.boolean().default(true),
    })
    .strict(),
  buses: z
    .object({
      operatorName: z.string().trim().min(2).max(100),
      busName: z.string().trim().min(2).max(100),
      busNumber: z.string().trim().min(3).max(30),
      originCity: z.string().trim().min(2).max(80),
      destinationCity: z.string().trim().min(2).max(80),
      departureTime: z.string().trim().min(4).max(10),
      arrivalTime: z.string().trim().min(4).max(10),
      durationMinutes: z.number().int().min(15),
      isAC: z.boolean().default(true),
      busType: z.enum(['sleeper', 'seater', 'semi_sleeper']),
      farePaise: z.number().int().min(0),
      cancellationPolicy: z.string().trim().min(5).max(300),
      isActive: z.boolean().default(true),
    })
    .strict(),
  cabs: z
    .object({
      vehicleType: z.enum(['mini', 'sedan', 'suv', 'premium']),
      modelName: z.string().trim().min(2).max(100),
      seats: z.number().int().min(2).max(12),
      baseFarePaise: z.number().int().min(0),
      perKmRatePaise: z.number().int().min(0),
      isActive: z.boolean().default(true),
    })
    .strict(),
  packages: z
    .object({
      slug: z.string().trim().min(2).max(100),
      title: z.string().trim().min(3).max(140),
      destinationSlug: z.string().trim().min(2).max(80),
      destinationName: z.string().trim().min(2).max(100),
      state: z.string().trim().min(2).max(80),
      durationDays: z.number().int().min(1),
      durationNights: z.number().int().min(0),
      imageUrl: z.string().trim().min(1),
      hotelDetails: z.string().trim().min(4).max(300),
      transportDetails: z.string().trim().min(4).max(300),
      cancellationPolicy: z.string().trim().min(4).max(300),
      pricePerPersonPaise: z.number().int().min(0),
      availableSlots: z.number().int().min(0).default(20),
      isActive: z.boolean().default(true),
    })
    .strict(),
  coupons: z
    .object({
      code: z.string().trim().toUpperCase().min(3).max(24),
      title: z.string().trim().min(3).max(100),
      description: z.string().trim().max(300).optional(),
      discountType: z.enum(['percentage', 'flat']),
      discountValue: z.number().int().positive(),
      minBookingPaise: z.number().int().min(0).default(0),
      usageLimit: z.number().int().min(1).default(1000),
      validFrom: z.coerce.date(),
      validUntil: z.coerce.date(),
      isActive: z.boolean().default(true),
    })
    .strict(),
};

function validateInventoryPayload(entity: string, raw: unknown, isPartial: boolean): Record<string, unknown> {
  const schema = INVENTORY_SCHEMAS[entity];
  if (!schema) throw Errors.badRequest(`Unsupported inventory entity: ${entity}`);
  const effective = isPartial ? schema.partial() : schema;
  const parsed = effective.parse(raw);
  if (Object.keys(parsed).length === 0) {
    throw Errors.badRequest('Inventory payload cannot be empty.');
  }
  return parsed;
}

const contentUpdateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  subtitle: z.string().trim().max(400).optional(),
  body: z.string().trim().max(4000).optional(),
  ctaLabel: z.string().trim().max(80).optional(),
  ctaLink: z.string().trim().max(200).optional(),
  isActive: z.boolean().optional(),
});

const settingUpdateSchema = z.object({
  value: z.union([z.string(), z.number(), z.boolean()]),
  description: z.string().trim().max(300).optional(),
});

// All admin routes strictly enforce authentication + admin/super_admin RBAC
adminRouter.use(authenticate, authorize('admin', 'super_admin'));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ENTITY_MODELS: Record<string, Model<any>> = {
  destinations: Destination,
  flights: Flight,
  hotels: Hotel,
  trains: Train,
  buses: Bus,
  cabs: Cab,
  packages: HolidayPackage,
  coupons: Coupon,
};

// --- Analytics & KPIs ---
adminRouter.get('/analytics', async (_req, res, next) => {
  try {
    const [
      totalUsers,
      totalBookings,
      pendingBookings,
      cancelledBookings,
      confirmedBookings,
      verifiedRevenueAgg,
      byTypeAgg,
      popularDestAgg,
      recentBookings,
    ] = await Promise.all([
      User.countDocuments({ deletedAt: { $exists: false } }),
      Booking.countDocuments(),
      Booking.countDocuments({ status: 'pending_payment' }),
      Booking.countDocuments({ status: { $in: ['cancelled', 'refund_pending', 'refunded'] } }),
      Booking.countDocuments({ status: 'confirmed' }),
      Payment.aggregate([
        { $match: { status: 'captured' } },
        { $group: { _id: null, totalPaise: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
      ]),
      Booking.aggregate([
        { $group: { _id: '$bookingType', count: { $sum: 1 }, revenuePaise: { $sum: '$pricing.totalAmountPaise' } } },
        { $sort: { count: -1 } },
      ]),
      Booking.aggregate([
        { $match: { 'itemSnapshot.destination': { $exists: true, $ne: null } } },
        { $group: { _id: '$itemSnapshot.destination', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 6 },
      ]),
      Booking.find().sort({ createdAt: -1 }).limit(8).select('bookingReference bookingType status pricing.totalAmountPaise itemSnapshot.title createdAt').lean(),
    ]);

    const verifiedRevenuePaise = verifiedRevenueAgg[0]?.totalPaise ?? 0;

    // Last 7 days trend
    const trendStart = new Date();
    trendStart.setDate(trendStart.getDate() - 6);
    trendStart.setHours(0, 0, 0, 0);
    const trends = await Booking.aggregate([
      { $match: { createdAt: { $gte: trendStart } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          bookings: { $sum: 1 },
          volumePaise: { $sum: '$pricing.totalAmountPaise' },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    sendSuccess(res, {
      kpis: {
        totalUsers,
        totalBookings,
        verifiedRevenuePaise,
        pendingBookings,
        cancelledBookings,
        confirmedBookings,
      },
      bookingsByType: byTypeAgg.map((b) => ({ type: b._id, count: b.count, revenuePaise: b.revenuePaise })),
      popularDestinations: popularDestAgg.map((d) => ({ destination: d._id, count: d.count })),
      trends: trends.map((t) => ({ date: t._id, bookings: t.bookings, volumePaise: t.volumePaise })),
      recentBookings,
    });
  } catch (err) {
    next(err);
  }
});

// --- Users Management ---
adminRouter.get('/users', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const filter: Record<string, unknown> = { deletedAt: { $exists: false } };
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ fullName: rx }, { email: rx }];
    }
    const [items, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments(filter),
    ]);
    sendSuccess(res, items, { meta: buildPaginationMeta(page, limit, total) });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/users/:id',
  validateObjectId('id'),
  validate({
    body: z.object({
      role: z.enum(['customer', 'admin', 'super_admin']).optional(),
      isActive: z.boolean().optional(),
    }),
  }),
  async (req, res, next) => {
    try {
      if (req.body.role === 'super_admin' && req.auth!.role !== 'super_admin') {
        throw Errors.forbidden('Only a Super Admin can assign the super_admin role.');
      }
      const user = await User.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true }).lean();
      if (!user) throw Errors.notFound('User not found.');
      const id = String(req.params.id);
      await recordAuditLog({
        req,
        action: 'ADMIN_UPDATE_USER',
        entityType: 'User',
        entityId: id,
        summary: `Updated user ${user.email}`,
        metadata: req.body,
      });
      sendSuccess(res, user, { message: 'User updated.' });
    } catch (err) {
      next(err);
    }
  }
);

// --- Bookings Management & CSV Export ---
adminRouter.get('/bookings', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
    const filter: Record<string, unknown> = {};
    if (typeof req.query.status === 'string' && req.query.status) filter.status = req.query.status;
    if (typeof req.query.bookingType === 'string' && req.query.bookingType) filter.bookingType = req.query.bookingType;
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const rx = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [{ bookingReference: rx }, { contactEmail: rx }, { 'itemSnapshot.title': rx }];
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

adminRouter.get('/bookings/export', async (_req, res, next) => {
  try {
    const rows = await Booking.find().sort({ createdAt: -1 }).limit(1000).lean();
    const header = ['Reference', 'Type', 'Status', 'PaymentStatus', 'TravelDate', 'Title', 'TotalINR', 'ContactEmail', 'CreatedAt'];
    const lines = [
      header.map(csvCell).join(','),
      ...rows.map((r) =>
        [
          r.bookingReference,
          r.bookingType,
          r.status,
          r.paymentStatus,
          r.travelDate,
          r.itemSnapshot?.title,
          (r.pricing.totalAmountPaise / 100).toFixed(2),
          r.contactEmail,
          r.createdAt.toISOString(),
        ]
          .map(csvCell)
          .join(',')
      ),
    ];
    await recordAuditLog({ req: _req, action: 'ADMIN_EXPORT_BOOKINGS', entityType: 'Booking', summary: `Exported ${rows.length} bookings to CSV` });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="yatra-mitra-bookings.csv"');
    res.send(lines.join('\n'));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/bookings/:id', validateObjectId('id'), validate({ body: adminUpdateBookingSchema }), async (req, res, next) => {
  try {
    const booking = await Booking.findByIdAndUpdate(req.params.id, { $set: { status: req.body.status } }, { new: true });
    if (!booking) throw Errors.notFound('Booking not found.');
    const id = String(req.params.id);
    await recordAuditLog({
      req,
      action: 'ADMIN_UPDATE_BOOKING',
      entityType: 'Booking',
      entityId: id,
      summary: `Changed booking ${booking.bookingReference} status to ${req.body.status}`,
      metadata: req.body,
    });
    sendSuccess(res, booking, { message: 'Booking status updated.' });
  } catch (err) {
    next(err);
  }
});

// --- Payments & Refunds ---
adminRouter.get('/payments', async (_req, res, next) => {
  try {
    const items = await Payment.find().sort({ createdAt: -1 }).limit(100).populate('bookingId', 'bookingReference status').lean();
    sendSuccess(res, items);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/payments/export', async (req, res, next) => {
  try {
    const rows = await Payment.find().sort({ createdAt: -1 }).limit(1000).populate('bookingId', 'bookingReference').lean();
    const header = ['OrderId', 'PaymentId', 'Provider', 'Status', 'AmountINR', 'CreatedAt'];
    const lines = [
      header.map(csvCell).join(','),
      ...rows.map((r) =>
        [
          r.providerOrderId,
          r.providerPaymentId ?? '',
          r.provider,
          r.status,
          (r.amountPaise / 100).toFixed(2),
          r.createdAt.toISOString(),
        ]
          .map(csvCell)
          .join(',')
      ),
    ];
    await recordAuditLog({ req, action: 'ADMIN_EXPORT_PAYMENTS', entityType: 'Payment', summary: `Exported ${rows.length} payments to CSV` });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="yatra-mitra-payments.csv"');
    res.send(lines.join('\n'));
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/refunds', async (_req, res, next) => {
  try {
    const items = await Refund.find().sort({ createdAt: -1 }).limit(100).populate('bookingId', 'bookingReference status itemSnapshot.title').lean();
    sendSuccess(res, items);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/refunds/:id',
  validateObjectId('id'),
  validate({ body: z.object({ status: z.enum(['processing', 'completed', 'rejected']) }) }),
  async (req, res, next) => {
    try {
      const refund = await runInTransaction(async (session) => {
        const doc = await Refund.findById(req.params.id).session(session);
        if (!doc) throw Errors.notFound('Refund not found.');
        if (doc.status === 'completed' || doc.status === 'rejected') {
          throw Errors.conflict(`Refund is already finalized (${doc.status}).`);
        }

        doc.status = req.body.status;
        doc.processedBy = req.auth!.userId as never;
        doc.processedAt = new Date();
        if (req.body.status === 'completed') {
          doc.providerRefundId = `rfnd_demo_${Date.now().toString(36)}`;
          await Booking.updateOne({ _id: doc.bookingId }, { $set: { status: 'refunded', refundStatus: 'completed' } }, { session });
          await Payment.updateOne({ _id: doc.paymentId }, { $set: { status: 'refunded' } }, { session });
        }
        await doc.save({ session });

        await Notification.create(
          [
            {
              userId: doc.userId,
              title: `Refund update: ${req.body.status.toUpperCase()}`,
              message: `Your refund of ₹${Math.round(doc.amountPaise / 100).toLocaleString('en-IN')} is now ${req.body.status}.`,
              type: 'refund',
              link: '/dashboard/payments',
            },
          ],
          { session }
        );
        return doc;
      });

      await recordAuditLog({
        req,
        action: 'ADMIN_UPDATE_REFUND',
        entityType: 'Refund',
        entityId: String(req.params.id),
        summary: `Updated refund status to ${req.body.status}`,
      });

      try {
        const [bookingDoc, userDoc] = await Promise.all([
          Booking.findById(refund.bookingId).select('bookingReference contactEmail').lean(),
          User.findById(refund.userId).select('fullName email').lean(),
        ]);
        const targetEmail = bookingDoc?.contactEmail || userDoc?.email;
        if (targetEmail) {
          const refundTpl = refundNotificationTemplate({
            fullName: userDoc?.fullName || 'Traveller',
            bookingReference: bookingDoc?.bookingReference || String(refund.bookingId),
            amountPaise: refund.amountPaise,
            status: refund.status,
            providerRefundId: refund.providerRefundId,
            paymentsUrl: buildTrustedFrontendUrl('/dashboard/payments'),
          });
          await sendTransactionalEmail({
            to: targetEmail,
            ...refundTpl,
            idempotencyKey: `refund-${refund.status}:${refund._id}`,
          });
        }
      } catch {
        // Never fail refund update if email dispatch fails
      }

      sendSuccess(res, refund, { message: 'Refund updated.' });
    } catch (err) {
      next(err);
    }
  }
);

// --- Reviews Moderation ---
adminRouter.get('/reviews', async (_req, res, next) => {
  try {
    const items = await Review.find().sort({ createdAt: -1 }).limit(100).lean();
    sendSuccess(res, items);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/reviews/:id', validateObjectId('id'), validate({ body: z.object({ isApproved: z.boolean() }) }), async (req, res, next) => {
  try {
    const item = await Review.findByIdAndUpdate(req.params.id, { $set: { isApproved: req.body.isApproved } }, { new: true });
    if (!item) throw Errors.notFound('Review not found.');
    await recordAuditLog({ req, action: 'ADMIN_MODERATE_REVIEW', entityType: 'Review', entityId: String(req.params.id), summary: `Set review approved=${req.body.isApproved}` });
    sendSuccess(res, item);
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/reviews/:id', validateObjectId('id'), async (req, res, next) => {
  try {
    await Review.findByIdAndDelete(req.params.id);
    await recordAuditLog({ req, action: 'ADMIN_DELETE_REVIEW', entityType: 'Review', entityId: String(req.params.id), summary: 'Deleted review' });
    sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
});

// --- Support Tickets ---
adminRouter.get('/support', async (_req, res, next) => {
  try {
    const items = await SupportTicket.find().sort({ createdAt: -1 }).limit(100).lean();
    sendSuccess(res, items);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/support/:id', validateObjectId('id'), validate({ body: updateSupportTicketSchema }), async (req, res, next) => {
  try {
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) throw Errors.notFound('Support ticket not found.');
    if (req.body.status) ticket.status = req.body.status;
    if (req.body.adminReply) {
      ticket.messages.push({
        senderRole: 'admin',
        senderName: req.auth!.fullName,
        body: req.body.adminReply,
        sentAt: new Date(),
      });
    }
    await ticket.save();

    await Notification.create({
      userId: ticket.userId,
      title: `Support ticket ${ticket.ticketNumber} updated`,
      message: req.body.adminReply ? 'Our team replied to your ticket.' : `Ticket status is now ${ticket.status}.`,
      type: 'support',
      link: '/dashboard/support',
    });

    await recordAuditLog({ req, action: 'ADMIN_REPLY_TICKET', entityType: 'SupportTicket', entityId: String(req.params.id), summary: `Updated ticket ${ticket.ticketNumber}` });
    sendSuccess(res, ticket);
  } catch (err) {
    next(err);
  }
});

// --- Content, Settings & Audit Logs ---
adminRouter.get('/content', async (_req, res, next) => {
  try {
    sendSuccess(res, await SiteContent.find().limit(50).lean());
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/content/:key', validate({ body: contentUpdateSchema }), async (req, res, next) => {
  try {
    const doc = await SiteContent.findOneAndUpdate(
      { key: req.params.key },
      { $set: { ...req.body, key: req.params.key, updatedBy: req.auth!.userId } },
      { new: true, upsert: true }
    );
    await recordAuditLog({ req, action: 'ADMIN_UPDATE_CONTENT', entityType: 'SiteContent', entityId: String(req.params.key), summary: `Updated content block ${String(req.params.key)}` });
    sendSuccess(res, doc);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/settings', async (_req, res, next) => {
  try {
    sendSuccess(res, await SystemSetting.find().limit(50).lean());
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/settings/:key', authorize('super_admin', 'admin'), validate({ body: settingUpdateSchema }), async (req, res, next) => {
  try {
    const doc = await SystemSetting.findOneAndUpdate(
      { key: req.params.key },
      { $set: { value: req.body.value, description: req.body.description ?? '', updatedBy: req.auth!.userId } },
      { new: true, upsert: true }
    );
    await recordAuditLog({ req, action: 'ADMIN_UPDATE_SETTING', entityType: 'SystemSetting', entityId: String(req.params.key), summary: `Updated setting ${String(req.params.key)}` });
    sendSuccess(res, doc);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/audit-logs', async (req, res, next) => {
  try {
    const limit = Math.min(200, Math.max(10, Number(req.query.limit ?? 80)));
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(limit).lean();
    sendSuccess(res, logs);
  } catch (err) {
    next(err);
  }
});

// --- Coupons shortcut with strict schema ---
adminRouter.post('/coupons', validate({ body: createCouponSchema }), async (req, res, next) => {
  try {
    const c = req.body;
    const created = await Coupon.create({
      code: c.code,
      title: c.title,
      description: c.description,
      discountType: c.discountType,
      discountValue: c.discountType === 'flat' ? rupeesToPaise(c.discountValue) : c.discountValue,
      maxDiscountPaise: c.maxDiscountRupees ? rupeesToPaise(c.maxDiscountRupees) : undefined,
      minBookingPaise: rupeesToPaise(c.minBookingRupees),
      applicableTypes: c.applicableTypes,
      usageLimit: c.usageLimit,
      validFrom: new Date(c.validFrom),
      validUntil: new Date(c.validUntil),
      isActive: c.isActive,
    });
    await recordAuditLog({ req, action: 'ADMIN_CREATE_COUPON', entityType: 'Coupon', entityId: String(created._id), summary: `Created coupon ${created.code}` });
    sendSuccess(res, created, { statusCode: 201 });
  } catch (err) {
    next(err);
  }
});

// --- Generic Audited Inventory CRUD ---
adminRouter.get('/inventory/:entity', async (req, res, next) => {
  try {
    const ModelRef = ENTITY_MODELS[req.params.entity];
    if (!ModelRef) throw Errors.badRequest(`Unsupported inventory entity: ${req.params.entity}`);
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 25)));
    const [items, total] = await Promise.all([
      ModelRef.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      ModelRef.countDocuments(),
    ]);
    sendSuccess(res, items, { meta: buildPaginationMeta(page, limit, total) });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/inventory/:entity', async (req, res, next) => {
  try {
    const entity = String(req.params.entity);
    const ModelRef = ENTITY_MODELS[entity];
    if (!ModelRef) throw Errors.badRequest(`Unsupported inventory entity: ${entity}`);
    const payload = validateInventoryPayload(entity, req.body, false);
    const doc = await ModelRef.create(payload);
    await recordAuditLog({
      req,
      action: `ADMIN_CREATE_${entity.toUpperCase()}`,
      entityType: entity,
      entityId: String(doc._id),
      summary: `Created ${entity} record`,
    });
    sendSuccess(res, doc, { statusCode: 201 });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/inventory/:entity/:id', validateObjectId('id'), async (req, res, next) => {
  try {
    const entity = String(req.params.entity);
    const id = String(req.params.id);
    const ModelRef = ENTITY_MODELS[entity];
    if (!ModelRef) throw Errors.badRequest(`Unsupported inventory entity: ${entity}`);
    const payload = validateInventoryPayload(entity, req.body, true);
    const doc = await ModelRef.findByIdAndUpdate(id, { $set: payload }, { new: true, runValidators: true });
    if (!doc) throw Errors.notFound('Record not found.');
    await recordAuditLog({
      req,
      action: `ADMIN_UPDATE_${entity.toUpperCase()}`,
      entityType: entity,
      entityId: id,
      summary: `Updated ${entity} record`,
    });
    sendSuccess(res, doc);
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/inventory/:entity/:id', validateObjectId('id'), async (req, res, next) => {
  try {
    const entity = String(req.params.entity);
    const id = String(req.params.id);
    const ModelRef = ENTITY_MODELS[entity];
    if (!ModelRef) throw Errors.badRequest(`Unsupported inventory entity: ${entity}`);
    await ModelRef.findByIdAndDelete(id);
    await recordAuditLog({
      req,
      action: `ADMIN_DELETE_${entity.toUpperCase()}`,
      entityType: entity,
      entityId: id,
      summary: `Deleted ${entity} record`,
    });
    sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
});
