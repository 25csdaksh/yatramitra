import { Router } from 'express';
import { z } from 'zod';
import {
  createReviewSchema,
  createSupportTicketSchema,
  updateProfileSchema,
} from '@yatra-mitra/shared';
import { authenticate } from '../middleware/auth.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import {
  Favorite,
  Notification,
  Review,
  SupportTicket,
  User,
  UserProfile,
} from '../models/index.js';
import { Errors } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';
import { buildTrustedFrontendUrl, sendTransactionalEmail } from '../services/emailProvider.js';
import { supportTicketAckTemplate } from '../services/emailTemplates.js';

export const userRouter = Router();

// --- Profile ---
userRouter.get('/users/profile', authenticate, async (req, res, next) => {
  try {
    const [user, profile] = await Promise.all([
      User.findById(req.auth!.userId).lean(),
      UserProfile.findOne({ userId: req.auth!.userId }).lean(),
    ]);
    if (!user) throw Errors.notFound('User not found.');
    sendSuccess(res, { user, profile });
  } catch (err) {
    next(err);
  }
});

userRouter.patch('/users/profile', authenticate, validate({ body: updateProfileSchema }), async (req, res, next) => {
  try {
    const { fullName, phone, preferredLanguage, ...profileFields } = req.body;
    const userUpdates: Record<string, unknown> = {};
    if (fullName !== undefined) userUpdates.fullName = fullName;
    if (phone !== undefined) userUpdates.phone = phone;
    if (preferredLanguage !== undefined) userUpdates.preferredLanguage = preferredLanguage;

    const [user, profile] = await Promise.all([
      Object.keys(userUpdates).length > 0
        ? User.findByIdAndUpdate(req.auth!.userId, { $set: userUpdates }, { new: true }).lean()
        : User.findById(req.auth!.userId).lean(),
      UserProfile.findOneAndUpdate(
        { userId: req.auth!.userId },
        { $set: profileFields },
        { new: true, upsert: true }
      ).lean(),
    ]);

    sendSuccess(res, { user, profile }, { message: 'Profile updated.' });
  } catch (err) {
    next(err);
  }
});

// --- Favorites ---
userRouter.get('/favorites', authenticate, async (req, res, next) => {
  try {
    const itemType = typeof req.query.itemType === 'string' ? req.query.itemType : undefined;
    const filter: Record<string, unknown> = { userId: req.auth!.userId };
    if (itemType) filter.itemType = itemType;
    const items = await Favorite.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    sendSuccess(res, items);
  } catch (err) {
    next(err);
  }
});

userRouter.post(
  '/favorites',
  authenticate,
  validate({
    body: z.object({
      itemType: z.enum(['destination', 'package', 'hotel']),
      itemId: z.string().min(1),
      title: z.string().min(1).max(160),
      subtitle: z.string().max(240).optional(),
      imageUrl: z.string().optional(),
      slug: z.string().optional(),
      pricePaise: z.number().int().min(0).optional(),
    }),
  }),
  async (req, res, next) => {
    try {
      const existing = await Favorite.findOne({
        userId: req.auth!.userId,
        itemType: req.body.itemType,
        itemId: req.body.itemId,
      });
      if (existing) {
        sendSuccess(res, existing, { message: 'Already saved to favorites.' });
        return;
      }
      const created = await Favorite.create({
        userId: req.auth!.userId,
        ...req.body,
      });
      sendSuccess(res, created, { statusCode: 201, message: 'Saved to your favorites.' });
    } catch (err) {
      next(err);
    }
  }
);

userRouter.delete('/favorites/:id', authenticate, validateObjectId('id'), async (req, res, next) => {
  try {
    const deleted = await Favorite.findOneAndDelete({ _id: req.params.id, userId: req.auth!.userId });
    if (!deleted) throw Errors.notFound('Saved item not found.');
    sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
});

// --- Reviews ---
userRouter.get('/reviews', async (req, res, next) => {
  try {
    const targetType = typeof req.query.targetType === 'string' ? req.query.targetType : undefined;
    const targetId = typeof req.query.targetId === 'string' ? req.query.targetId : undefined;
    const filter: Record<string, unknown> = { isApproved: true };
    if (targetType) filter.targetType = targetType;
    if (targetId) filter.targetId = targetId;
    const reviews = await Review.find(filter).sort({ createdAt: -1 }).limit(24).lean();
    sendSuccess(res, reviews);
  } catch (err) {
    next(err);
  }
});

userRouter.post('/reviews', authenticate, validate({ body: createReviewSchema }), async (req, res, next) => {
  try {
    const review = await Review.create({
      userId: req.auth!.userId,
      userName: req.auth!.fullName,
      ...req.body,
      isApproved: true,
    });
    sendSuccess(res, review, { statusCode: 201, message: 'Thank you for sharing your review.' });
  } catch (err) {
    next(err);
  }
});

// --- Notifications ---
userRouter.get('/notifications', authenticate, async (req, res, next) => {
  try {
    const [items, unreadCount] = await Promise.all([
      Notification.find({ userId: req.auth!.userId }).sort({ createdAt: -1 }).limit(50).lean(),
      Notification.countDocuments({ userId: req.auth!.userId, isRead: false }),
    ]);
    sendSuccess(res, { items, unreadCount });
  } catch (err) {
    next(err);
  }
});

userRouter.patch('/notifications/read-all', authenticate, async (req, res, next) => {
  try {
    await Notification.updateMany({ userId: req.auth!.userId, isRead: false }, { $set: { isRead: true } });
    sendSuccess(res, { updated: true });
  } catch (err) {
    next(err);
  }
});

userRouter.patch('/notifications/:id/read', authenticate, validateObjectId('id'), async (req, res, next) => {
  try {
    await Notification.updateOne({ _id: req.params.id, userId: req.auth!.userId }, { $set: { isRead: true } });
    sendSuccess(res, { updated: true });
  } catch (err) {
    next(err);
  }
});

// --- Support Tickets ---
userRouter.get('/support', authenticate, async (req, res, next) => {
  try {
    const tickets = await SupportTicket.find({ userId: req.auth!.userId }).sort({ createdAt: -1 }).limit(50).lean();
    sendSuccess(res, tickets);
  } catch (err) {
    next(err);
  }
});

userRouter.post('/support', authenticate, validate({ body: createSupportTicketSchema }), async (req, res, next) => {
  try {
    const ticketNumber = `SUP-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    const ticket = await SupportTicket.create({
      ticketNumber,
      userId: req.auth!.userId,
      userEmail: req.auth!.email,
      userName: req.auth!.fullName,
      subject: req.body.subject,
      category: req.body.category,
      bookingReference: req.body.bookingReference,
      priority: req.body.priority,
      status: 'open',
      messages: [
        {
          senderRole: 'customer',
          senderName: req.auth!.fullName,
          body: req.body.message,
          sentAt: new Date(),
        },
      ],
    });
    try {
      const ackTpl = supportTicketAckTemplate({
        fullName: req.auth!.fullName,
        ticketNumber,
        subject: req.body.subject,
        category: req.body.category,
        priority: req.body.priority,
        supportUrl: buildTrustedFrontendUrl('/dashboard/support'),
      });
      await sendTransactionalEmail({
        to: req.auth!.email,
        ...ackTpl,
        idempotencyKey: `support-ack:${ticket._id}`,
      });
    } catch {
      // Never fail support ticket creation if email dispatch fails
    }

    sendSuccess(res, ticket, { statusCode: 201, message: `Support ticket ${ticketNumber} created.` });
  } catch (err) {
    next(err);
  }
});

userRouter.get('/support/:id', authenticate, validateObjectId('id'), async (req, res, next) => {
  try {
    const ticket = await SupportTicket.findById(req.params.id).lean();
    if (!ticket) throw Errors.notFound('Ticket not found.');
    const isAdmin = req.auth!.role === 'admin' || req.auth!.role === 'super_admin';
    if (String(ticket.userId) !== req.auth!.userId && !isAdmin) throw Errors.forbidden();
    sendSuccess(res, ticket);
  } catch (err) {
    next(err);
  }
});
