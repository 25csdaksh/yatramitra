import { Router } from 'express';
import {
  busSearchSchema,
  cabSearchSchema,
  couponValidateSchema,
  destinationQuerySchema,
  flightSearchSchema,
  hotelSearchSchema,
  newsletterSubscribeSchema,
  packageCustomizationSchema,
  packageSearchSchema,
  rupeesToPaise,
  trainSearchSchema,
} from '@yatra-mitra/shared';
import { optionalAuth } from '../middleware/auth.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import {
  Bus,
  Cab,
  Coupon,
  Destination,
  DestinationCategory,
  Flight,
  HolidayPackage,
  Hotel,
  NewsletterSubscriber,
  PackageCustomization,
  Review,
  SiteContent,
  Train,
} from '../models/index.js';
import { validateAndCalculateCoupon } from '../services/bookingService.js';
import {
  getBusSeatsForDate,
  getHotelRoomsWithAvailability,
  searchBusesAdapter,
  searchCabsAdapter,
  searchFlightsAdapter,
  searchHotelsAdapter,
  searchTrainsAdapter,
} from '../services/travelProviders.js';
import { Errors } from '../utils/errors.js';
import { buildPaginationMeta, escapeRegex, sendSuccess } from '../utils/response.js';

export const catalogRouter = Router();

// --- Destinations ---
catalogRouter.get('/destinations/categories', async (_req, res, next) => {
  try {
    const categories = await DestinationCategory.find({ isActive: true }).sort({ displayOrder: 1 }).lean();
    sendSuccess(res, categories);
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/destinations', validate({ query: destinationQuerySchema }), async (req, res, next) => {
  try {
    const q = req.query as unknown as {
      page: number;
      limit: number;
      search?: string;
      sort?: string;
      vibe?: string;
      region?: string;
      isPopular?: boolean;
      maxBudget?: number;
    };

    const filter: Record<string, unknown> = { isActive: true, deletedAt: { $exists: false } };
    if (q.vibe) filter.vibes = q.vibe;
    if (q.region) filter.region = new RegExp(escapeRegex(q.region), 'i');
    if (q.isPopular !== undefined) filter.isPopular = q.isPopular;
    if (q.maxBudget) filter.startingBudgetPaise = { $lte: rupeesToPaise(q.maxBudget) };
    if (q.search) {
      const rx = new RegExp(escapeRegex(q.search), 'i');
      filter.$or = [{ name: rx }, { state: rx }, { tagline: rx }, { vibes: rx }];
    }

    let sortObj: Record<string, 1 | -1> = { isPopular: -1, rating: -1 };
    if (q.sort === 'budget_asc') sortObj = { startingBudgetPaise: 1 };
    if (q.sort === 'rating') sortObj = { rating: -1 };
    if (q.sort === 'name') sortObj = { name: 1 };

    const skip = (q.page - 1) * q.limit;
    const [items, total] = await Promise.all([
      Destination.find(filter).sort(sortObj).skip(skip).limit(q.limit).lean(),
      Destination.countDocuments(filter),
    ]);

    sendSuccess(res, items, { meta: buildPaginationMeta(q.page, q.limit, total) });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/destinations/:slug', async (req, res, next) => {
  try {
    const destination = await Destination.findOne({ slug: req.params.slug.toLowerCase(), isActive: true }).lean();
    if (!destination) throw Errors.notFound('Destination not found.');

    const [hotels, packages, reviews] = await Promise.all([
      Hotel.find({ destinationSlug: destination.slug, isActive: true }).limit(4).lean(),
      HolidayPackage.find({ destinationSlug: destination.slug, isActive: true }).limit(4).lean(),
      Review.find({ targetType: 'destination', targetId: destination.slug, isApproved: true }).sort({ createdAt: -1 }).limit(6).lean(),
    ]);

    sendSuccess(res, { destination, hotels, packages, reviews });
  } catch (err) {
    next(err);
  }
});

// --- Flights ---
catalogRouter.get('/flights', validate({ query: flightSearchSchema }), async (req, res, next) => {
  try {
    const q = req.query as unknown as Record<string, unknown>;
    const result = await searchFlightsAdapter({
      from: q.from as string | undefined,
      to: q.to as string | undefined,
      departureDate: q.departureDate as string | undefined,
      travelClass: q.travelClass as string | undefined,
      maxPricePaise: q.maxPrice ? rupeesToPaise(Number(q.maxPrice)) : undefined,
      airline: q.airline as string | undefined,
      nonStopOnly: q.nonStopOnly as boolean | undefined,
      departureSlot: q.departureSlot as string | undefined,
      maxDuration: q.maxDuration as number | undefined,
      page: Number(q.page ?? 1),
      limit: Number(q.limit ?? 12),
      sort: q.sort as string | undefined,
    });
    sendSuccess(res, result.items, {
      meta: buildPaginationMeta(Number(q.page ?? 1), Number(q.limit ?? 12), result.total),
      message: result.meta.notice,
      demoMode: true,
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/flights/:id', validateObjectId('id'), async (req, res, next) => {
  try {
    const flight = await Flight.findOne({ _id: req.params.id, isActive: true }).lean();
    if (!flight) throw Errors.notFound('Flight not found.');
    sendSuccess(res, flight, { demoMode: true });
  } catch (err) {
    next(err);
  }
});

// --- Hotels ---
catalogRouter.get('/hotels', validate({ query: hotelSearchSchema }), async (req, res, next) => {
  try {
    const q = req.query as unknown as Record<string, unknown>;
    const result = await searchHotelsAdapter({
      destination: q.destination as string | undefined,
      minPricePaise: q.minPrice !== undefined ? rupeesToPaise(Number(q.minPrice)) : undefined,
      maxPricePaise: q.maxPrice !== undefined ? rupeesToPaise(Number(q.maxPrice)) : undefined,
      starRating: q.starRating as number | undefined,
      minGuestRating: q.minGuestRating as number | undefined,
      propertyType: q.propertyType as string | undefined,
      amenity: q.amenity as string | undefined,
      maxDistanceKm: q.maxDistanceKm as number | undefined,
      search: q.search as string | undefined,
      page: Number(q.page ?? 1),
      limit: Number(q.limit ?? 12),
      sort: q.sort as string | undefined,
    });
    sendSuccess(res, result.items, {
      meta: buildPaginationMeta(Number(q.page ?? 1), Number(q.limit ?? 12), result.total),
      demoMode: true,
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/hotels/:slugOrId', async (req, res, next) => {
  try {
    const key = req.params.slugOrId;
    const isId = /^[a-f\d]{24}$/i.test(key);
    const hotel = await Hotel.findOne(isId ? { _id: key, isActive: true } : { slug: key.toLowerCase(), isActive: true }).lean();
    if (!hotel) throw Errors.notFound('Hotel not found.');

    const checkIn = typeof req.query.checkIn === 'string' ? req.query.checkIn : undefined;
    const checkOut = typeof req.query.checkOut === 'string' ? req.query.checkOut : undefined;
    const [rooms, reviews] = await Promise.all([
      getHotelRoomsWithAvailability(String(hotel._id), checkIn, checkOut),
      Review.find({ targetType: 'hotel', targetId: String(hotel._id), isApproved: true }).sort({ createdAt: -1 }).limit(10).lean(),
    ]);

    sendSuccess(res, { hotel, rooms, reviews }, { demoMode: true });
  } catch (err) {
    next(err);
  }
});

// --- Trains ---
catalogRouter.get('/trains', validate({ query: trainSearchSchema }), async (req, res, next) => {
  try {
    const q = req.query as unknown as Record<string, unknown>;
    const result = await searchTrainsAdapter({
      from: q.from as string | undefined,
      to: q.to as string | undefined,
      travelClass: q.travelClass as string | undefined,
      page: Number(q.page ?? 1),
      limit: Number(q.limit ?? 12),
    });
    sendSuccess(res, result.items, {
      meta: buildPaginationMeta(Number(q.page ?? 1), Number(q.limit ?? 12), result.total),
      message: result.meta.notice,
      demoMode: true,
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/trains/:id', validateObjectId('id'), async (req, res, next) => {
  try {
    const train = await Train.findOne({ _id: req.params.id, isActive: true }).lean();
    if (!train) throw Errors.notFound('Train not found.');
    sendSuccess(res, train, { demoMode: true });
  } catch (err) {
    next(err);
  }
});

// --- Buses ---
catalogRouter.get('/buses', validate({ query: busSearchSchema }), async (req, res, next) => {
  try {
    const q = req.query as unknown as Record<string, unknown>;
    const result = await searchBusesAdapter({
      from: q.from as string | undefined,
      to: q.to as string | undefined,
      isAC: q.isAC as boolean | undefined,
      busType: q.busType as string | undefined,
      operator: q.operator as string | undefined,
      maxPricePaise: q.maxPrice ? rupeesToPaise(Number(q.maxPrice)) : undefined,
      page: Number(q.page ?? 1),
      limit: Number(q.limit ?? 12),
    });
    sendSuccess(res, result.items, {
      meta: buildPaginationMeta(Number(q.page ?? 1), Number(q.limit ?? 12), result.total),
      demoMode: true,
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/buses/:id/seats', validateObjectId('id'), async (req, res, next) => {
  try {
    const bus = await Bus.findOne({ _id: req.params.id, isActive: true }).lean();
    if (!bus) throw Errors.notFound('Bus not found.');
    const journeyDate = typeof req.query.journeyDate === 'string' ? req.query.journeyDate : undefined;
    const seats = await getBusSeatsForDate(String(bus._id), journeyDate);
    sendSuccess(res, { bus, seats }, { demoMode: true });
  } catch (err) {
    next(err);
  }
});

// --- Cabs ---
catalogRouter.get('/cabs', validate({ query: cabSearchSchema }), async (req, res, next) => {
  try {
    const q = req.query as unknown as Record<string, unknown>;
    const result = await searchCabsAdapter({
      tripType: q.tripType as string | undefined,
      vehicleType: q.vehicleType as string | undefined,
      pickupCity: q.pickupCity as string | undefined,
      distanceKm: q.distanceKm as number | undefined,
      page: Number(q.page ?? 1),
      limit: Number(q.limit ?? 12),
    });
    sendSuccess(res, result.items, {
      meta: buildPaginationMeta(Number(q.page ?? 1), Number(q.limit ?? 12), result.total),
      demoMode: true,
    });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/cabs/:id', validateObjectId('id'), async (req, res, next) => {
  try {
    const cab = await Cab.findOne({ _id: req.params.id, isActive: true }).lean();
    if (!cab) throw Errors.notFound('Cab not found.');
    sendSuccess(res, cab, { demoMode: true });
  } catch (err) {
    next(err);
  }
});

// --- Holiday Packages ---
catalogRouter.get('/packages', validate({ query: packageSearchSchema }), async (req, res, next) => {
  try {
    const q = req.query as unknown as Record<string, unknown>;
    const filter: Record<string, unknown> = { isActive: true, deletedAt: { $exists: false } };
    if (q.category) filter.categories = q.category;
    if (q.vibe) filter.vibes = q.vibe;
    if (q.isTrending !== undefined) filter.isTrending = q.isTrending;
    if (q.maxDays) filter.durationDays = { $lte: Number(q.maxDays) };
    if (q.destination) {
      const rx = new RegExp(escapeRegex(String(q.destination)), 'i');
      filter.$or = [{ destinationName: rx }, { state: rx }, { title: rx }, { destinationSlug: rx }];
    }
    if (q.minPrice !== undefined || q.maxPrice !== undefined) {
      const pr: Record<string, number> = {};
      if (q.minPrice !== undefined) pr.$gte = rupeesToPaise(Number(q.minPrice));
      if (q.maxPrice !== undefined) pr.$lte = rupeesToPaise(Number(q.maxPrice));
      filter.pricePerPersonPaise = pr;
    }

    let sortObj: Record<string, 1 | -1> = { isTrending: -1, rating: -1 };
    if (q.sort === 'price_asc') sortObj = { pricePerPersonPaise: 1 };
    if (q.sort === 'price_desc') sortObj = { pricePerPersonPaise: -1 };
    if (q.sort === 'duration') sortObj = { durationDays: 1 };

    const page = Number(q.page ?? 1);
    const limit = Number(q.limit ?? 12);
    const [items, total] = await Promise.all([
      HolidayPackage.find(filter).sort(sortObj).skip((page - 1) * limit).limit(limit).lean(),
      HolidayPackage.countDocuments(filter),
    ]);
    sendSuccess(res, items, { meta: buildPaginationMeta(page, limit, total) });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/packages/:slugOrId', async (req, res, next) => {
  try {
    const key = req.params.slugOrId;
    const isId = /^[a-f\d]{24}$/i.test(key);
    const pkg = await HolidayPackage.findOne(
      isId ? { _id: key, isActive: true } : { slug: key.toLowerCase(), isActive: true }
    ).lean();
    if (!pkg) throw Errors.notFound('Holiday package not found.');
    const reviews = await Review.find({ targetType: 'package', targetId: String(pkg._id), isApproved: true })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();
    sendSuccess(res, { package: pkg, reviews });
  } catch (err) {
    next(err);
  }
});

catalogRouter.post('/packages/:id/customize', optionalAuth, validateObjectId('id'), validate({ body: packageCustomizationSchema }), async (req, res, next) => {
  try {
    const pkg = await HolidayPackage.findById(req.params.id).lean();
    if (!pkg) throw Errors.notFound('Package not found.');

    const record = await PackageCustomization.create({
      packageId: pkg._id,
      userId: req.auth?.userId,
      preferredDate: req.body.preferredDate,
      travellers: req.body.travellers,
      budgetPaise: req.body.budgetRupees ? rupeesToPaise(req.body.budgetRupees) : undefined,
      notes: req.body.notes,
      contactEmail: req.body.contactEmail,
      contactPhone: req.body.contactPhone,
    });
    sendSuccess(res, record, {
      statusCode: 201,
      message: 'Customization request submitted. Our travel team will respond shortly.',
    });
  } catch (err) {
    next(err);
  }
});

// --- Coupons ---
catalogRouter.get('/coupons', async (_req, res, next) => {
  try {
    const now = new Date();
    const coupons = await Coupon.find({
      isActive: true,
      validFrom: { $lte: now },
      validUntil: { $gte: now },
    })
      .select('code title description discountType discountValue maxDiscountPaise minBookingPaise applicableTypes validUntil')
      .lean();
    sendSuccess(res, coupons);
  } catch (err) {
    next(err);
  }
});

catalogRouter.post('/coupons/validate', validate({ body: couponValidateSchema }), async (req, res, next) => {
  try {
    const result = await validateAndCalculateCoupon({
      code: req.body.code,
      bookingType: req.body.bookingType,
      baseAndTaxesPaise: req.body.subtotalPaise,
    });
    sendSuccess(res, result, { message: `Coupon ${result.couponCode} applied!` });
  } catch (err) {
    next(err);
  }
});

// --- Newsletter & Public Content ---
catalogRouter.post('/newsletter/subscribe', validate({ body: newsletterSubscribeSchema }), async (req, res, next) => {
  try {
    await NewsletterSubscriber.updateOne(
      { email: req.body.email },
      { $set: { email: req.body.email, isActive: true } },
      { upsert: true }
    );
    sendSuccess(res, { subscribed: true }, { message: 'Thank you for subscribing to Yatra Mitra fare alerts.' });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get('/content', async (_req, res, next) => {
  try {
    const blocks = await SiteContent.find({ isActive: true }).lean();
    sendSuccess(res, blocks);
  } catch (err) {
    next(err);
  }
});
