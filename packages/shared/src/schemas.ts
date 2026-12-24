import { z } from 'zod';
import {
  ACCOMMODATION_PREFERENCES,
  BOOKING_STATUSES,
  BOOKING_TYPES,
  CAB_TRIP_TYPES,
  CAB_VEHICLE_TYPES,
  FLIGHT_CLASSES,
  FOOD_PREFERENCES,
  LANGUAGES,
  PACKAGE_CATEGORIES,
  TICKET_STATUSES,
  TRAIN_CLASSES,
  TRANSPORT_PREFERENCES,
  TRAVEL_STYLES,
  VIBES,
} from './constants.js';

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password is too long')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{10,14}$/, 'Enter a valid 10-digit mobile number')
  .optional()
  .or(z.literal(''));

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  email: emailSchema,
  password: passwordSchema,
  phone: phoneSchema,
  preferredLanguage: z.enum(LANGUAGES).optional().default('en'),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(128),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, 'Invalid reset token'),
  password: passwordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().min(16, 'Invalid verification token'),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  phone: phoneSchema,
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say']).optional(),
  preferredLanguage: z.enum(LANGUAGES).optional(),
  preferredTravelStyle: z.enum(TRAVEL_STYLES).optional(),
  emergencyContactName: z.string().trim().max(100).optional(),
  emergencyContactPhone: phoneSchema,
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  search: z.string().trim().max(120).optional(),
  sort: z.string().trim().max(50).optional(),
});

export const destinationQuerySchema = paginationQuerySchema.extend({
  vibe: z.enum(VIBES).optional(),
  region: z.string().trim().max(60).optional(),
  isPopular: z.coerce.boolean().optional(),
  maxBudget: z.coerce.number().min(0).optional(),
});

export const flightSearchSchema = paginationQuerySchema.extend({
  from: z.string().trim().max(40).optional(),
  to: z.string().trim().max(40).optional(),
  departureDate: z.string().optional(),
  returnDate: z.string().optional(),
  tripType: z.enum(['one_way', 'round_trip']).default('one_way'),
  adults: z.coerce.number().int().min(1).max(9).default(1),
  children: z.coerce.number().int().min(0).max(9).default(0),
  infants: z.coerce.number().int().min(0).max(4).default(0),
  travelClass: z.enum(FLIGHT_CLASSES).default('economy'),
  maxPrice: z.coerce.number().min(0).optional(),
  airline: z.string().trim().max(60).optional(),
  nonStopOnly: z.coerce.boolean().optional(),
  departureSlot: z.enum(['early_morning', 'morning', 'afternoon', 'evening', 'night']).optional(),
  maxDuration: z.coerce.number().min(0).optional(),
});

export const hotelSearchSchema = paginationQuerySchema.extend({
  destination: z.string().trim().max(80).optional(),
  checkIn: z.string().optional(),
  checkOut: z.string().optional(),
  rooms: z.coerce.number().int().min(1).max(10).default(1),
  adults: z.coerce.number().int().min(1).max(20).default(2),
  children: z.coerce.number().int().min(0).max(10).default(0),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  starRating: z.coerce.number().int().min(1).max(5).optional(),
  minGuestRating: z.coerce.number().min(0).max(5).optional(),
  propertyType: z.string().trim().max(40).optional(),
  amenity: z.string().trim().max(60).optional(),
  maxDistanceKm: z.coerce.number().min(0).optional(),
});

export const trainSearchSchema = paginationQuerySchema.extend({
  from: z.string().trim().max(40).optional(),
  to: z.string().trim().max(40).optional(),
  journeyDate: z.string().optional(),
  travelClass: z.enum(TRAIN_CLASSES).optional(),
  passengers: z.coerce.number().int().min(1).max(6).default(1),
});

export const busSearchSchema = paginationQuerySchema.extend({
  from: z.string().trim().max(60).optional(),
  to: z.string().trim().max(60).optional(),
  journeyDate: z.string().optional(),
  isAC: z.coerce.boolean().optional(),
  busType: z.enum(['sleeper', 'seater', 'semi_sleeper']).optional(),
  operator: z.string().trim().max(80).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
});

export const cabSearchSchema = paginationQuerySchema.extend({
  tripType: z.enum(CAB_TRIP_TYPES).optional(),
  vehicleType: z.enum(CAB_VEHICLE_TYPES).optional(),
  pickupCity: z.string().trim().max(80).optional(),
  dropCity: z.string().trim().max(80).optional(),
  pickupDateTime: z.string().optional(),
  distanceKm: z.coerce.number().min(1).max(3000).optional(),
});

export const packageSearchSchema = paginationQuerySchema.extend({
  category: z.enum(PACKAGE_CATEGORIES).optional(),
  destination: z.string().trim().max(80).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  maxDays: z.coerce.number().int().min(1).max(30).optional(),
  vibe: z.enum(VIBES).optional(),
  isTrending: z.coerce.boolean().optional(),
});

export const passengerSchema = z.object({
  fullName: z.string().trim().min(2, 'Passenger name is required').max(100),
  age: z.coerce.number().int().min(0).max(120),
  gender: z.enum(['male', 'female', 'other']),
  seatNumber: z.string().trim().max(12).optional(),
  idType: z.enum(['aadhaar', 'passport', 'driving_license', 'voter_id', 'none']).optional().default('none'),
  idNumberLast4: z.string().trim().max(8).optional(),
});

export const createBookingSchema = z.object({
  bookingType: z.enum(BOOKING_TYPES),
  itemId: z.string().min(1, 'Selected item ID is required'),
  subItemId: z.string().optional(), // e.g., roomId or fareCode or trainClass
  travelDate: z.string().min(1, 'Travel date is required'),
  returnDate: z.string().optional(),
  passengers: z.array(passengerSchema).min(1, 'At least one passenger/guest is required').max(12),
  quantity: z.coerce.number().int().min(1).max(10).default(1), // rooms or travelers
  seatNumbers: z.array(z.string().trim().max(12)).optional(),
  boardingPoint: z.string().trim().max(120).optional(),
  droppingPoint: z.string().trim().max(120).optional(),
  pickupLocation: z.string().trim().max(200).optional(),
  dropLocation: z.string().trim().max(200).optional(),
  estimatedDistanceKm: z.coerce.number().min(1).max(3000).optional(),
  tripType: z.enum(['one_way', 'round_trip']).optional(),
  couponCode: z.string().trim().toUpperCase().max(32).optional(),
  specialRequests: z.string().trim().max(500).optional(),
  contactEmail: emailSchema,
  contactPhone: z.string().trim().regex(/^\+?[0-9]{10,14}$/, 'Enter a valid contact phone number'),
});

export const cancelBookingSchema = z.object({
  reason: z.string().trim().min(5, 'Please provide a brief cancellation reason').max(500),
});

export const paymentVerifySchema = z.object({
  bookingId: z.string().min(1),
  providerOrderId: z.string().min(1),
  providerPaymentId: z.string().min(1),
  providerSignature: z.string().min(1),
  simulateOutcome: z.enum(['success', 'failure']).optional(),
});

export const couponValidateSchema = z.object({
  code: z.string().trim().toUpperCase().min(2).max(32),
  bookingType: z.enum(BOOKING_TYPES),
  subtotalPaise: z.coerce.number().int().min(0),
});

export const tripPlannerInputSchema = z.object({
  title: z.string().trim().max(120).optional(),
  startingCity: z.string().trim().min(2, 'Starting city is required').max(80),
  destination: z.string().trim().max(80).optional(),
  preferredRegion: z.string().trim().max(80).optional(),
  scope: z.enum(['domestic', 'international']).default('domestic'),
  startDate: z.string().min(1, 'Start date is required'),
  days: z.coerce.number().int().min(1, 'Minimum 1 day').max(21, 'Maximum 21 days'),
  travellers: z.coerce.number().int().min(1, 'Minimum 1 traveller').max(20),
  totalBudgetRupees: z.coerce.number().min(2000, 'Minimum budget is ₹2,000').max(10000000),
  travelStyle: z.enum(TRAVEL_STYLES),
  transportPreference: z.enum(TRANSPORT_PREFERENCES),
  accommodationPreference: z.enum(ACCOMMODATION_PREFERENCES),
  foodPreference: z.enum(FOOD_PREFERENCES),
  activitiesPreference: z.array(z.string().trim().max(50)).max(10).default([]),
});

export const updateItineraryDaySchema = z.object({
  dayNumber: z.coerce.number().int().min(1),
  title: z.string().trim().min(2).max(160),
  summary: z.string().trim().max(400).optional(),
  morning: z.string().trim().max(300).optional(),
  afternoon: z.string().trim().max(300).optional(),
  evening: z.string().trim().max(300).optional(),
  stayNote: z.string().trim().max(200).optional(),
  foodNote: z.string().trim().max(200).optional(),
  estimatedCostPaise: z.coerce.number().int().min(0).optional(),
});

export const createReviewSchema = z.object({
  targetType: z.enum(['destination', 'hotel', 'package', 'flight', 'bus', 'cab', 'train']),
  targetId: z.string().min(1),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().min(3).max(120),
  comment: z.string().trim().min(10).max(1500),
});

export const createSupportTicketSchema = z.object({
  subject: z.string().trim().min(5).max(160),
  category: z.enum(['booking', 'payment', 'refund', 'technical', 'customization', 'general']),
  bookingReference: z.string().trim().max(40).optional(),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  message: z.string().trim().min(10).max(2000),
});

export const updateSupportTicketSchema = z.object({
  status: z.enum(TICKET_STATUSES).optional(),
  adminReply: z.string().trim().min(2).max(2000).optional(),
});

export const newsletterSubscribeSchema = z.object({
  email: emailSchema,
});

export const packageCustomizationSchema = z.object({
  packageId: z.string().min(1),
  preferredDate: z.string().min(1),
  travellers: z.coerce.number().int().min(1).max(30),
  budgetRupees: z.coerce.number().min(1000).max(10000000).optional(),
  notes: z.string().trim().min(10).max(1000),
  contactEmail: emailSchema,
  contactPhone: z.string().trim().regex(/^\+?[0-9]{10,14}$/, 'Enter a valid mobile number'),
});

export const adminUpdateBookingSchema = z.object({
  status: z.enum(BOOKING_STATUSES),
  note: z.string().trim().max(400).optional(),
});

export const createCouponSchema = z.object({
  code: z.string().trim().toUpperCase().min(3).max(24),
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().max(300).optional(),
  discountType: z.enum(['percentage', 'flat']),
  discountValue: z.coerce.number().positive(), // percentage (1-60) or flat rupees
  maxDiscountRupees: z.coerce.number().min(0).optional(),
  minBookingRupees: z.coerce.number().min(0).default(0),
  applicableTypes: z.array(z.enum(BOOKING_TYPES)).default(['flight', 'hotel', 'train', 'bus', 'cab', 'package']),
  usageLimit: z.coerce.number().int().min(1).max(100000).default(1000),
  validFrom: z.string(),
  validUntil: z.string(),
  isActive: z.boolean().default(true),
});
