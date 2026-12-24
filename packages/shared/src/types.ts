import type { z } from 'zod';
import type {
  BookingStatus,
  BookingType,
  Language,
  PaymentStatus,
  RefundStatus,
  TravelCategory,
  UserRole,
  Vibe,
} from './constants.js';
import type {
  createBookingSchema,
  createCouponSchema,
  createReviewSchema,
  createSupportTicketSchema,
  loginSchema,
  passengerSchema,
  registerSchema,
  tripPlannerInputSchema,
  updateItineraryDaySchema,
  updateProfileSchema,
} from './schemas.js';

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type PassengerInput = z.infer<typeof passengerSchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type TripPlannerInput = z.infer<typeof tripPlannerInputSchema>;
export type UpdateItineraryDayInput = z.infer<typeof updateItineraryDaySchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type CreateSupportTicketInput = z.infer<typeof createSupportTicketSchema>;
export type CreateCouponInput = z.infer<typeof createCouponSchema>;

export interface ApiResponse<T> {
  success: true;
  message?: string;
  data: T;
  meta?: PaginationMeta;
  demoMode?: boolean;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, string[] | string>;
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isEmailVerified: boolean;
  preferredLanguage: Language;
  phone?: string;
  city?: string;
  state?: string;
}

export interface PriceBreakdown {
  baseAmountPaise: number;
  taxesAndFeesPaise: number;
  discountPaise: number;
  totalAmountPaise: number;
  currency: 'INR';
  couponCode?: string;
}

export interface DestinationDTO {
  _id: string;
  slug: string;
  name: string;
  state: string;
  country: string;
  region: string;
  tagline: string;
  description: string;
  imageUrl: string;
  vibes: Vibe[];
  isPopular: boolean;
  bestTimeToVisit: string;
  idealDurationDays: number;
  startingBudgetPaise: number;
  averageDailyCostPaise: number;
  nearestAirport?: string;
  nearestStation?: string;
  coordinates: { lat: number; lng: number };
  highlights: string[];
  rating: number;
  reviewCount: number;
}

export interface BudgetAllocation {
  transportPaise: number;
  accommodationPaise: number;
  foodPaise: number;
  activitiesPaise: number;
  localTransportPaise: number;
  emergencyBufferPaise: number;
  totalEstimatedPaise: number;
}

export interface ItineraryDayDTO {
  dayNumber: number;
  title: string;
  summary: string;
  morning: string;
  afternoon: string;
  evening: string;
  stayNote: string;
  foodNote: string;
  travelTip: string;
  estimatedCostPaise: number;
  area: string;
}

export interface BookingSummaryDTO {
  _id: string;
  bookingReference: string;
  bookingType: BookingType;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  refundStatus?: RefundStatus;
  travelDate: string;
  returnDate?: string;
  itemSnapshot: {
    title: string;
    subtitle?: string;
    imageUrl?: string;
    provider?: string;
    origin?: string;
    destination?: string;
    referenceCode?: string;
    isDemoInventory: boolean;
  };
  pricing: PriceBreakdown;
  createdAt: string;
}

export interface CategoryMeta {
  id: TravelCategory;
  label: string;
  description: string;
  path: string;
}
