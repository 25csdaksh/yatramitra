export const APP_NAME = 'Yatra Mitra';
export const APP_TAGLINE = 'Your Journey. Your Budget. Your Way.';
export const DEFAULT_CURRENCY = 'INR';
export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export const USER_ROLES = ['customer', 'admin', 'super_admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const LANGUAGES = ['en', 'gu', 'hi'] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_LABELS: Record<Language, string> = {
  en: 'English',
  gu: 'ગુજરાતી',
  hi: 'हिन्दी',
};

export const TRAVEL_CATEGORIES = [
  'flights',
  'hotels',
  'trains',
  'buses',
  'cabs',
  'packages',
] as const;
export type TravelCategory = (typeof TRAVEL_CATEGORIES)[number];

export const VIBES = [
  'beaches',
  'mountains',
  'adventure',
  'nature',
  'historical',
  'spiritual',
  'wildlife',
  'romantic',
] as const;
export type Vibe = (typeof VIBES)[number];

export const BOOKING_TYPES = [
  'flight',
  'hotel',
  'train',
  'bus',
  'cab',
  'package',
] as const;
export type BookingType = (typeof BOOKING_TYPES)[number];

export const BOOKING_STATUSES = [
  'pending_payment',
  'confirmed',
  'cancelled',
  'completed',
  'failed',
  'refund_pending',
  'refunded',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const PAYMENT_STATUSES = [
  'created',
  'authorized',
  'captured',
  'failed',
  'refund_initiated',
  'refunded',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const REFUND_STATUSES = [
  'requested',
  'processing',
  'completed',
  'rejected',
] as const;
export type RefundStatus = (typeof REFUND_STATUSES)[number];

export const FLIGHT_CLASSES = ['economy', 'premium_economy', 'business', 'first'] as const;
export type FlightClass = (typeof FLIGHT_CLASSES)[number];

export const TRAIN_CLASSES = ['SL', '3A', '2A', '1A', 'CC', 'EC'] as const;
export type TrainClass = (typeof TRAIN_CLASSES)[number];

export const CAB_TRIP_TYPES = ['local_rental', 'airport_transfer', 'outstation_one_way', 'outstation_round_trip'] as const;
export type CabTripType = (typeof CAB_TRIP_TYPES)[number];

export const CAB_VEHICLE_TYPES = ['mini', 'sedan', 'suv', 'premium'] as const;
export type CabVehicleType = (typeof CAB_VEHICLE_TYPES)[number];

export const PACKAGE_CATEGORIES = [
  'domestic',
  'international',
  'family',
  'honeymoon',
  'adventure',
  'luxury',
  'budget',
  'weekend',
] as const;
export type PackageCategory = (typeof PACKAGE_CATEGORIES)[number];

export const TRAVEL_STYLES = [
  'budget',
  'adventure',
  'luxury',
  'family',
  'couple',
  'backpacking',
  'nature',
  'spiritual',
  'historical',
] as const;
export type TravelStyle = (typeof TRAVEL_STYLES)[number];

export const TRANSPORT_PREFERENCES = ['bus', 'train', 'flight', 'car', 'bike'] as const;
export type TransportPreference = (typeof TRANSPORT_PREFERENCES)[number];

export const ACCOMMODATION_PREFERENCES = ['hostel', 'budget_hotel', 'boutique', 'resort', 'homestay', 'luxury_hotel'] as const;
export type AccommodationPreference = (typeof ACCOMMODATION_PREFERENCES)[number];

export const FOOD_PREFERENCES = [
  'vegetarian',
  'pure_vegetarian',
  'jain',
  'vegan',
  'non_vegetarian',
  'no_preference',
] as const;
export type FoodPreference = (typeof FOOD_PREFERENCES)[number];

export const TICKET_STATUSES = ['open', 'in_progress', 'resolved', 'closed'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const INDIAN_AIRPORTS = [
  { code: 'DEL', city: 'New Delhi', name: 'Indira Gandhi International Airport', state: 'Delhi' },
  { code: 'BOM', city: 'Mumbai', name: 'Chhatrapati Shivaji Maharaj International Airport', state: 'Maharashtra' },
  { code: 'BLR', city: 'Bengaluru', name: 'Kempegowda International Airport', state: 'Karnataka' },
  { code: 'AMD', city: 'Ahmedabad', name: 'Sardar Vallabhbhai Patel International Airport', state: 'Gujarat' },
  { code: 'GOI', city: 'Goa', name: 'Dabolim Airport', state: 'Goa' },
  { code: 'JAI', city: 'Jaipur', name: 'Jaipur International Airport', state: 'Rajasthan' },
  { code: 'COK', city: 'Kochi', name: 'Cochin International Airport', state: 'Kerala' },
  { code: 'SXR', city: 'Srinagar', name: 'Sheikh ul-Alam International Airport', state: 'Jammu & Kashmir' },
  { code: 'UDR', city: 'Udaipur', name: 'Maharana Pratap Airport', state: 'Rajasthan' },
  { code: 'DED', city: 'Dehradun', name: 'Jolly Grant Airport', state: 'Uttarakhand' },
  { code: 'MAA', city: 'Chennai', name: 'Chennai International Airport', state: 'Tamil Nadu' },
  { code: 'CCU', city: 'Kolkata', name: 'Netaji Subhas Chandra Bose International Airport', state: 'West Bengal' },
  { code: 'HYD', city: 'Hyderabad', name: 'Rajiv Gandhi International Airport', state: 'Telangana' },
  { code: 'PNQ', city: 'Pune', name: 'Pune Airport', state: 'Maharashtra' },
  { code: 'IXC', city: 'Chandigarh', name: 'Shaheed Bhagat Singh International Airport', state: 'Chandigarh' },
] as const;

export const INDIAN_RAIL_STATIONS = [
  { code: 'NDLS', city: 'New Delhi', name: 'New Delhi Railway Station' },
  { code: 'MMCT', city: 'Mumbai', name: 'Mumbai Central' },
  { code: 'ADI', city: 'Ahmedabad', name: 'Ahmedabad Junction' },
  { code: 'JP', city: 'Jaipur', name: 'Jaipur Junction' },
  { code: 'MAO', city: 'Goa', name: 'Madgaon Junction' },
  { code: 'UDZ', city: 'Udaipur', name: 'Udaipur City' },
  { code: 'ERS', city: 'Kochi', name: 'Ernakulam Junction' },
  { code: 'HW', city: 'Haridwar', name: 'Haridwar Junction' },
  { code: 'CDG', city: 'Chandigarh', name: 'Chandigarh Junction' },
  { code: 'SBC', city: 'Bengaluru', name: 'KSR Bengaluru City' },
] as const;

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  return paise / 100;
}

export function formatINR(paise: number, options?: { maximumFractionDigits?: number }): string {
  const rupees = paiseToRupees(Number.isFinite(paise) ? paise : 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: options?.maximumFractionDigits ?? (rupees % 1 === 0 ? 0 : 2),
  }).format(rupees);
}

export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function formatISTDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: DEFAULT_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}
