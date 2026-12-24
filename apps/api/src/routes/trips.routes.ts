import { Router } from 'express';
import { z } from 'zod';
import {
  rupeesToPaise,
  tripPlannerInputSchema,
  updateItineraryDaySchema,
} from '@yatra-mitra/shared';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import { Itinerary, Notification, Trip } from '../models/index.js';
import { generateSmartTripPlan } from '../services/aiPlannerService.js';
import { generateTripItineraryPdf } from '../services/pdfService.js';
import { Errors } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';

export const tripsRouter = Router();

tripsRouter.post('/trips/plan', optionalAuth, validate({ body: tripPlannerInputSchema }), async (req, res, next) => {
  try {
    const input = req.body;
    const plan = await generateSmartTripPlan(input);

    if (req.auth) {
      const trip = await Trip.create({
        userId: req.auth.userId,
        title: input.title || plan.title,
        startingCity: input.startingCity,
        destination: plan.destination,
        preferredRegion: input.preferredRegion,
        scope: input.scope,
        startDate: input.startDate,
        days: input.days,
        travellers: input.travellers,
        totalBudgetPaise: rupeesToPaise(input.totalBudgetRupees),
        travelStyle: input.travelStyle,
        transportPreference: input.transportPreference,
        accommodationPreference: input.accommodationPreference,
        foodPreference: input.foodPreference,
        activitiesPreference: input.activitiesPreference,
        budgetAllocation: plan.budgetAllocation,
        feasibility: plan.feasibility,
        transportSuggestions: plan.transportSuggestions,
        accommodationSuggestions: plan.accommodationSuggestions,
        foodSuggestions: plan.foodSuggestions,
        seasonalNote: plan.seasonalNote,
        providerUsed: plan.providerUsed,
        isSaved: true,
      });

      const itinerary = await Itinerary.create({
        tripId: trip._id,
        userId: req.auth.userId,
        days: plan.days,
        version: 1,
      });

      await Notification.create({
        userId: req.auth.userId,
        title: `Trip plan saved: ${trip.title}`,
        message: `Feasibility status: ${plan.feasibility.status.toUpperCase()}. You can edit any day or export as PDF.`,
        type: 'trip',
        link: `/trip-planner?tripId=${trip._id}`,
      });

      sendSuccess(res, { trip, itinerary, saved: true }, { statusCode: 201 });
      return;
    }

    // Unauthenticated preview mode
    sendSuccess(
      res,
      {
        trip: {
          title: input.title || plan.title,
          startingCity: input.startingCity,
          destination: plan.destination,
          scope: input.scope,
          startDate: input.startDate,
          days: input.days,
          travellers: input.travellers,
          totalBudgetPaise: rupeesToPaise(input.totalBudgetRupees),
          travelStyle: input.travelStyle,
          transportPreference: input.transportPreference,
          accommodationPreference: input.accommodationPreference,
          foodPreference: input.foodPreference,
          budgetAllocation: plan.budgetAllocation,
          feasibility: plan.feasibility,
          transportSuggestions: plan.transportSuggestions,
          accommodationSuggestions: plan.accommodationSuggestions,
          foodSuggestions: plan.foodSuggestions,
          seasonalNote: plan.seasonalNote,
          providerUsed: plan.providerUsed,
        },
        itinerary: { days: plan.days, version: 1 },
        saved: false,
      },
      { message: 'Sign in to save, edit days, or download this itinerary as PDF.' }
    );
  } catch (err) {
    next(err);
  }
});

tripsRouter.get('/trips', authenticate, async (req, res, next) => {
  try {
    const trips = await Trip.find({ userId: req.auth!.userId }).sort({ createdAt: -1 }).limit(50).lean();
    sendSuccess(res, trips);
  } catch (err) {
    next(err);
  }
});

tripsRouter.get('/trips/:id', authenticate, validateObjectId('id'), async (req, res, next) => {
  try {
    const trip = await Trip.findById(req.params.id).lean();
    if (!trip) throw Errors.notFound('Trip plan not found.');
    if (String(trip.userId) !== req.auth!.userId && req.auth!.role === 'customer') {
      throw Errors.forbidden();
    }
    const itinerary = await Itinerary.findOne({ tripId: trip._id }).lean();
    sendSuccess(res, { trip, itinerary });
  } catch (err) {
    next(err);
  }
});

tripsRouter.post('/trips/:id/regenerate', authenticate, validateObjectId('id'), async (req, res, next) => {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip) throw Errors.notFound('Trip plan not found.');
    if (String(trip.userId) !== req.auth!.userId) throw Errors.forbidden();

    const newDest = typeof req.body?.destination === 'string' && req.body.destination.trim()
      ? req.body.destination.trim()
      : trip.destination;

    const plan = await generateSmartTripPlan({
      startingCity: trip.startingCity,
      destination: newDest,
      scope: trip.scope,
      startDate: trip.startDate,
      days: trip.days,
      travellers: trip.travellers,
      totalBudgetRupees: Math.round(trip.totalBudgetPaise / 100),
      travelStyle: trip.travelStyle as never,
      transportPreference: trip.transportPreference as never,
      accommodationPreference: trip.accommodationPreference as never,
      foodPreference: trip.foodPreference as never,
      activitiesPreference: trip.activitiesPreference,
    });

    trip.destination = plan.destination;
    trip.title = plan.title;
    trip.budgetAllocation = plan.budgetAllocation;
    trip.feasibility = plan.feasibility;
    trip.transportSuggestions = plan.transportSuggestions;
    trip.accommodationSuggestions = plan.accommodationSuggestions;
    trip.foodSuggestions = plan.foodSuggestions;
    trip.seasonalNote = plan.seasonalNote;
    trip.providerUsed = plan.providerUsed;
    await trip.save();

    const itinerary = await Itinerary.findOneAndUpdate(
      { tripId: trip._id },
      { $set: { days: plan.days }, $inc: { version: 1 } },
      { new: true, upsert: true }
    );

    sendSuccess(res, { trip, itinerary }, { message: 'Itinerary regenerated.' });
  } catch (err) {
    next(err);
  }
});

tripsRouter.patch('/trips/:id/itinerary/day', authenticate, validateObjectId('id'), validate({ body: updateItineraryDaySchema }), async (req, res, next) => {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip) throw Errors.notFound('Trip plan not found.');
    if (String(trip.userId) !== req.auth!.userId) throw Errors.forbidden();

    const itinerary = await Itinerary.findOne({ tripId: trip._id });
    if (!itinerary) throw Errors.notFound('Itinerary not found.');

    const dayIdx = itinerary.days.findIndex((d) => d.dayNumber === req.body.dayNumber);
    if (dayIdx === -1) throw Errors.badRequest(`Day ${req.body.dayNumber} not found in itinerary.`);

    const current = itinerary.days[dayIdx];
    current.title = req.body.title;
    if (req.body.summary !== undefined) current.summary = req.body.summary;
    if (req.body.morning !== undefined) current.morning = req.body.morning;
    if (req.body.afternoon !== undefined) current.afternoon = req.body.afternoon;
    if (req.body.evening !== undefined) current.evening = req.body.evening;
    if (req.body.stayNote !== undefined) current.stayNote = req.body.stayNote;
    if (req.body.foodNote !== undefined) current.foodNote = req.body.foodNote;
    if (req.body.estimatedCostPaise !== undefined) current.estimatedCostPaise = req.body.estimatedCostPaise;
    itinerary.markModified('days');
    itinerary.version += 1;
    await itinerary.save();

    sendSuccess(res, itinerary, { message: `Day ${req.body.dayNumber} updated.` });
  } catch (err) {
    next(err);
  }
});

tripsRouter.patch(
  '/trips/:id/destination',
  authenticate,
  validateObjectId('id'),
  validate({ body: z.object({ destination: z.string().min(2).max(80) }) }),
  async (req, res, next) => {
    try {
      const trip = await Trip.findById(req.params.id);
      if (!trip) throw Errors.notFound('Trip plan not found.');
      if (String(trip.userId) !== req.auth!.userId) throw Errors.forbidden();

      const plan = await generateSmartTripPlan({
        startingCity: trip.startingCity,
        destination: req.body.destination,
        scope: trip.scope,
        startDate: trip.startDate,
        days: trip.days,
        travellers: trip.travellers,
        totalBudgetRupees: Math.round(trip.totalBudgetPaise / 100),
        travelStyle: trip.travelStyle as never,
        transportPreference: trip.transportPreference as never,
        accommodationPreference: trip.accommodationPreference as never,
        foodPreference: trip.foodPreference as never,
        activitiesPreference: trip.activitiesPreference,
      });

      trip.destination = plan.destination;
      trip.title = plan.title;
      trip.budgetAllocation = plan.budgetAllocation;
      trip.feasibility = plan.feasibility;
      trip.transportSuggestions = plan.transportSuggestions;
      trip.accommodationSuggestions = plan.accommodationSuggestions;
      trip.foodSuggestions = plan.foodSuggestions;
      trip.seasonalNote = plan.seasonalNote;
      await trip.save();

      const itinerary = await Itinerary.findOneAndUpdate(
        { tripId: trip._id },
        { $set: { days: plan.days }, $inc: { version: 1 } },
        { new: true, upsert: true }
      );

      sendSuccess(res, { trip, itinerary }, { message: `Destination switched to ${plan.destination}.` });
    } catch (err) {
      next(err);
    }
  }
);

tripsRouter.get('/trips/:id/pdf', authenticate, validateObjectId('id'), async (req, res, next) => {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip) throw Errors.notFound('Trip plan not found.');
    if (String(trip.userId) !== req.auth!.userId && req.auth!.role === 'customer') throw Errors.forbidden();
    const itinerary = await Itinerary.findOne({ tripId: trip._id });
    if (!itinerary) throw Errors.notFound('Itinerary not found.');

    const pdfBuffer = await generateTripItineraryPdf(trip, itinerary);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="YatraMitra-Plan-${trip.destination.replace(/\s+/g, '-')}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

tripsRouter.delete('/trips/:id', authenticate, validateObjectId('id'), async (req, res, next) => {
  try {
    const trip = await Trip.findOneAndDelete({ _id: req.params.id, userId: req.auth!.userId });
    if (!trip) throw Errors.notFound('Trip not found.');
    await Itinerary.deleteOne({ tripId: trip._id });
    sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
});
