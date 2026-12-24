import mongoose, { Schema, type Document, type Model } from 'mongoose';
import {
  CAB_TRIP_TYPES,
  CAB_VEHICLE_TYPES,
  FLIGHT_CLASSES,
  PACKAGE_CATEGORIES,
  TRAIN_CLASSES,
  VIBES,
  type CabTripType,
  type CabVehicleType,
  type FlightClass,
  type PackageCategory,
  type TrainClass,
  type Vibe,
} from '@yatra-mitra/shared';

export interface IDestinationCategory extends Document {
  slug: string;
  name: string;
  description: string;
  vibe: Vibe;
  imageUrl: string;
  displayOrder: number;
  isActive: boolean;
}

const destinationCategorySchema = new Schema<IDestinationCategory>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    vibe: { type: String, enum: VIBES, required: true, index: true },
    imageUrl: { type: String, required: true },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export interface IDestination extends Document {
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
  bestMonths: number[];
  idealDurationDays: number;
  startingBudgetPaise: number;
  averageDailyCostPaise: number;
  nearestAirport?: string;
  nearestStation?: string;
  coordinates: { lat: number; lng: number };
  highlights: string[];
  localFoods: string[];
  rating: number;
  reviewCount: number;
  isActive: boolean;
  deletedAt?: Date;
}

const destinationSchema = new Schema<IDestination>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, index: true },
    state: { type: String, required: true, trim: true },
    country: { type: String, default: 'India', index: true },
    region: { type: String, required: true, index: true },
    tagline: { type: String, required: true },
    description: { type: String, required: true },
    imageUrl: { type: String, required: true },
    vibes: [{ type: String, enum: VIBES, index: true }],
    isPopular: { type: Boolean, default: false, index: true },
    bestTimeToVisit: { type: String, required: true },
    bestMonths: [{ type: Number, min: 1, max: 12 }],
    idealDurationDays: { type: Number, required: true, min: 1, max: 21 },
    startingBudgetPaise: { type: Number, required: true, min: 0 },
    averageDailyCostPaise: { type: Number, required: true, min: 0 },
    nearestAirport: { type: String },
    nearestStation: { type: String },
    coordinates: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    highlights: [{ type: String }],
    localFoods: [{ type: String }],
    rating: { type: Number, default: 4.5, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
    deletedAt: { type: Date },
  },
  { timestamps: true }
);

destinationSchema.index({ name: 'text', state: 'text', tagline: 'text', description: 'text' });
destinationSchema.index({ isPopular: 1, rating: -1 });
destinationSchema.index({ isActive: 1, isPopular: -1, rating: -1 });

export interface IFlightFareOption {
  code: string;
  name: string;
  cabinClass: FlightClass;
  pricePaise: number;
  taxesPaise: number;
  cabinBaggageKg: number;
  checkInBaggageKg: number;
  isRefundable: boolean;
  cancellationFeePaise: number;
  mealIncluded: boolean;
  seatsAvailable: number;
}

export interface IFlight extends Document {
  flightNumber: string;
  airline: string;
  airlineCode: string;
  originCode: string;
  originCity: string;
  destinationCode: string;
  destinationCity: string;
  departureTime: string; // HH:mm IST
  arrivalTime: string; // HH:mm IST
  durationMinutes: number;
  stops: number;
  stopCities: string[];
  operatingDays: number[]; // 0=Sun..6=Sat
  fareOptions: IFlightFareOption[];
  isDemoInventory: boolean;
  provider: string;
  isActive: boolean;
  deletedAt?: Date;
}

const flightFareOptionSchema = new Schema<IFlightFareOption>(
  {
    code: { type: String, required: true },
    name: { type: String, required: true },
    cabinClass: { type: String, enum: FLIGHT_CLASSES, required: true },
    pricePaise: { type: Number, required: true, min: 0 },
    taxesPaise: { type: Number, required: true, min: 0 },
    cabinBaggageKg: { type: Number, default: 7 },
    checkInBaggageKg: { type: Number, default: 15 },
    isRefundable: { type: Boolean, default: false },
    cancellationFeePaise: { type: Number, default: 0 },
    mealIncluded: { type: Boolean, default: false },
    seatsAvailable: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const flightSchema = new Schema<IFlight>(
  {
    flightNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    airline: { type: String, required: true, index: true },
    airlineCode: { type: String, required: true },
    originCode: { type: String, required: true, uppercase: true, index: true },
    originCity: { type: String, required: true, index: true },
    destinationCode: { type: String, required: true, uppercase: true, index: true },
    destinationCity: { type: String, required: true, index: true },
    departureTime: { type: String, required: true },
    arrivalTime: { type: String, required: true },
    durationMinutes: { type: Number, required: true, min: 20 },
    stops: { type: Number, default: 0, min: 0 },
    stopCities: [{ type: String }],
    operatingDays: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] },
    fareOptions: { type: [flightFareOptionSchema], required: true },
    isDemoInventory: { type: Boolean, default: true },
    provider: { type: String, default: 'demo' },
    isActive: { type: Boolean, default: true, index: true },
    deletedAt: { type: Date },
  },
  { timestamps: true }
);

flightSchema.index({ originCode: 1, destinationCode: 1, isActive: 1 });
flightSchema.index({ stops: 1, durationMinutes: 1 });

export interface IHotel extends Document {
  slug: string;
  name: string;
  destinationSlug: string;
  city: string;
  state: string;
  address: string;
  propertyType: 'hotel' | 'resort' | 'boutique' | 'homestay' | 'heritage' | 'hostel';
  starRating: number;
  guestRating: number;
  reviewCount: number;
  distanceFromCenterKm: number;
  description: string;
  images: string[];
  amenities: string[];
  cancellationPolicy: string;
  checkInTime: string;
  checkOutTime: string;
  coordinates: { lat: number; lng: number };
  startingPricePaise: number;
  isDemoInventory: boolean;
  provider: string;
  isActive: boolean;
  deletedAt?: Date;
}

const hotelSchema = new Schema<IHotel>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    destinationSlug: { type: String, required: true, lowercase: true, index: true },
    city: { type: String, required: true, index: true },
    state: { type: String, required: true },
    address: { type: String, required: true },
    propertyType: {
      type: String,
      enum: ['hotel', 'resort', 'boutique', 'homestay', 'heritage', 'hostel'],
      default: 'hotel',
      index: true,
    },
    starRating: { type: Number, required: true, min: 1, max: 5, index: true },
    guestRating: { type: Number, default: 4.3, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
    distanceFromCenterKm: { type: Number, default: 2, min: 0 },
    description: { type: String, required: true },
    images: [{ type: String, required: true }],
    amenities: [{ type: String }],
    cancellationPolicy: { type: String, required: true },
    checkInTime: { type: String, default: '14:00' },
    checkOutTime: { type: String, default: '11:00' },
    coordinates: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    startingPricePaise: { type: Number, required: true, min: 0, index: true },
    isDemoInventory: { type: Boolean, default: true },
    provider: { type: String, default: 'demo' },
    isActive: { type: Boolean, default: true, index: true },
    deletedAt: { type: Date },
  },
  { timestamps: true }
);

hotelSchema.index({ city: 1, starRating: -1, startingPricePaise: 1 });
hotelSchema.index({ isActive: 1, guestRating: -1, startingPricePaise: 1 });
hotelSchema.index({ destinationSlug: 1, isActive: 1 });

export interface IHotelRoom extends Document {
  hotelId: mongoose.Types.ObjectId;
  name: string;
  description: string;
  bedType: string;
  maxAdults: number;
  maxChildren: number;
  sizeSqFt: number;
  pricePerNightPaise: number;
  taxPercent: number;
  amenities: string[];
  breakfastIncluded: boolean;
  isRefundable: boolean;
  totalUnits: number;
  bookedUnitsByDate: Map<string, number>;
  isActive: boolean;
}

const hotelRoomSchema = new Schema<IHotelRoom>(
  {
    hotelId: { type: Schema.Types.ObjectId, ref: 'Hotel', required: true, index: true },
    name: { type: String, required: true },
    description: { type: String, required: true },
    bedType: { type: String, default: 'King Bed' },
    maxAdults: { type: Number, default: 2, min: 1 },
    maxChildren: { type: Number, default: 1, min: 0 },
    sizeSqFt: { type: Number, default: 280 },
    pricePerNightPaise: { type: Number, required: true, min: 0 },
    taxPercent: { type: Number, default: 12, min: 0, max: 28 },
    amenities: [{ type: String }],
    breakfastIncluded: { type: Boolean, default: false },
    isRefundable: { type: Boolean, default: true },
    totalUnits: { type: Number, required: true, min: 1, default: 5 },
    bookedUnitsByDate: { type: Map, of: Number, default: {} },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export interface ITrainClassOption {
  classCode: TrainClass;
  className: string;
  farePaise: number;
  availableSeats: number;
  statusLabel: string;
}

export interface ITrain extends Document {
  trainNumber: string;
  trainName: string;
  originCode: string;
  originCity: string;
  destinationCode: string;
  destinationCity: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  runningDays: number[];
  classes: ITrainClassOption[];
  isDemoInventory: boolean;
  provider: string;
  isActive: boolean;
}

const trainClassSchema = new Schema<ITrainClassOption>(
  {
    classCode: { type: String, enum: TRAIN_CLASSES, required: true },
    className: { type: String, required: true },
    farePaise: { type: Number, required: true, min: 0 },
    availableSeats: { type: Number, required: true, min: 0 },
    statusLabel: { type: String, default: 'AVAILABLE' },
  },
  { _id: false }
);

const trainSchema = new Schema<ITrain>(
  {
    trainNumber: { type: String, required: true, unique: true, trim: true },
    trainName: { type: String, required: true, trim: true },
    originCode: { type: String, required: true, uppercase: true, index: true },
    originCity: { type: String, required: true, index: true },
    destinationCode: { type: String, required: true, uppercase: true, index: true },
    destinationCity: { type: String, required: true, index: true },
    departureTime: { type: String, required: true },
    arrivalTime: { type: String, required: true },
    durationMinutes: { type: Number, required: true },
    runningDays: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] },
    classes: { type: [trainClassSchema], required: true },
    isDemoInventory: { type: Boolean, default: true },
    provider: { type: String, default: 'demo' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

trainSchema.index({ originCode: 1, destinationCode: 1 });

export interface IBus extends Document {
  operatorName: string;
  busName: string;
  busNumber: string;
  originCity: string;
  destinationCity: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  isAC: boolean;
  busType: 'sleeper' | 'seater' | 'semi_sleeper';
  farePaise: number;
  taxPercent: number;
  amenities: string[];
  boardingPoints: { name: string; time: string; address: string }[];
  droppingPoints: { name: string; time: string; address: string }[];
  rating: number;
  totalSeats: number;
  cancellationPolicy: string;
  isDemoInventory: boolean;
  provider: string;
  isActive: boolean;
}

const busSchema = new Schema<IBus>(
  {
    operatorName: { type: String, required: true, index: true },
    busName: { type: String, required: true },
    busNumber: { type: String, required: true, unique: true },
    originCity: { type: String, required: true, index: true },
    destinationCity: { type: String, required: true, index: true },
    departureTime: { type: String, required: true },
    arrivalTime: { type: String, required: true },
    durationMinutes: { type: Number, required: true },
    isAC: { type: Boolean, default: true },
    busType: { type: String, enum: ['sleeper', 'seater', 'semi_sleeper'], required: true },
    farePaise: { type: Number, required: true, min: 0 },
    taxPercent: { type: Number, default: 5 },
    amenities: [{ type: String }],
    boardingPoints: [
      {
        name: { type: String, required: true },
        time: { type: String, required: true },
        address: { type: String, required: true },
      },
    ],
    droppingPoints: [
      {
        name: { type: String, required: true },
        time: { type: String, required: true },
        address: { type: String, required: true },
      },
    ],
    rating: { type: Number, default: 4.3, min: 0, max: 5 },
    totalSeats: { type: Number, default: 24 },
    cancellationPolicy: { type: String, required: true },
    isDemoInventory: { type: Boolean, default: true },
    provider: { type: String, default: 'demo' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

busSchema.index({ originCity: 1, destinationCity: 1, isActive: 1 });

export interface IBusSeat extends Document {
  busId: mongoose.Types.ObjectId;
  seatNumber: string;
  deck: 'lower' | 'upper';
  row: number;
  column: number;
  seatType: 'seater' | 'sleeper';
  farePaise: number;
  genderRestriction: 'none' | 'female_only' | 'male_only';
  reservedDates: string[]; // YYYY-MM-DD strings atomically added via $addToSet
}

const busSeatSchema = new Schema<IBusSeat>(
  {
    busId: { type: Schema.Types.ObjectId, ref: 'Bus', required: true, index: true },
    seatNumber: { type: String, required: true },
    deck: { type: String, enum: ['lower', 'upper'], default: 'lower' },
    row: { type: Number, required: true },
    column: { type: Number, required: true },
    seatType: { type: String, enum: ['seater', 'sleeper'], default: 'sleeper' },
    farePaise: { type: Number, required: true, min: 0 },
    genderRestriction: { type: String, enum: ['none', 'female_only', 'male_only'], default: 'none' },
    reservedDates: { type: [String], default: [] },
  },
  { timestamps: true }
);

busSeatSchema.index({ busId: 1, seatNumber: 1 }, { unique: true });

export interface ICab extends Document {
  vehicleType: CabVehicleType;
  modelName: string;
  tripTypes: CabTripType[];
  seats: number;
  luggageBags: number;
  isAC: boolean;
  baseFarePaise: number;
  perKmRatePaise: number;
  driverAllowancePerDayPaise: number;
  minKmPerDay: number;
  fuelType: 'petrol' | 'diesel' | 'cng' | 'electric';
  features: string[];
  citiesAvailable: string[];
  driverDemoName: string;
  driverDemoRating: number;
  driverDemoPhoneMasked: string;
  isDemoInventory: boolean;
  provider: string;
  isActive: boolean;
}

const cabSchema = new Schema<ICab>(
  {
    vehicleType: { type: String, enum: CAB_VEHICLE_TYPES, required: true, index: true },
    modelName: { type: String, required: true },
    tripTypes: [{ type: String, enum: CAB_TRIP_TYPES }],
    seats: { type: Number, required: true, min: 2 },
    luggageBags: { type: Number, default: 2 },
    isAC: { type: Boolean, default: true },
    baseFarePaise: { type: Number, required: true, min: 0 },
    perKmRatePaise: { type: Number, required: true, min: 0 },
    driverAllowancePerDayPaise: { type: Number, default: 30000 },
    minKmPerDay: { type: Number, default: 250 },
    fuelType: { type: String, enum: ['petrol', 'diesel', 'cng', 'electric'], default: 'cng' },
    features: [{ type: String }],
    citiesAvailable: [{ type: String }],
    driverDemoName: { type: String, default: 'Ramesh Patel (Demo Driver)' },
    driverDemoRating: { type: Number, default: 4.8 },
    driverDemoPhoneMasked: { type: String, default: '+91 98XXX XXX21' },
    isDemoInventory: { type: Boolean, default: true },
    provider: { type: String, default: 'demo' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export interface IHolidayPackage extends Document {
  slug: string;
  title: string;
  destinationSlug: string;
  destinationName: string;
  state: string;
  country: string;
  categories: PackageCategory[];
  vibes: Vibe[];
  durationDays: number;
  durationNights: number;
  imageUrl: string;
  galleryImages: string[];
  hotelDetails: string;
  includedMeals: string[];
  transportDetails: string;
  activities: string[];
  itinerary: { dayNumber: number; title: string; description: string; meals: string }[];
  inclusions: string[];
  exclusions: string[];
  cancellationPolicy: string;
  pricePerPersonPaise: number;
  originalPricePaise?: number;
  taxPercent: number;
  rating: number;
  reviewCount: number;
  isTrending: boolean;
  isFeaturedDeal: boolean;
  availableSlots: number;
  isDemoInventory: boolean;
  isActive: boolean;
  deletedAt?: Date;
}

const holidayPackageSchema = new Schema<IHolidayPackage>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    destinationSlug: { type: String, required: true, index: true },
    destinationName: { type: String, required: true, index: true },
    state: { type: String, required: true },
    country: { type: String, default: 'India' },
    categories: [{ type: String, enum: PACKAGE_CATEGORIES, index: true }],
    vibes: [{ type: String, enum: VIBES }],
    durationDays: { type: Number, required: true, min: 1 },
    durationNights: { type: Number, required: true, min: 0 },
    imageUrl: { type: String, required: true },
    galleryImages: [{ type: String }],
    hotelDetails: { type: String, required: true },
    includedMeals: [{ type: String }],
    transportDetails: { type: String, required: true },
    activities: [{ type: String }],
    itinerary: [
      {
        dayNumber: { type: Number, required: true },
        title: { type: String, required: true },
        description: { type: String, required: true },
        meals: { type: String, default: 'Breakfast' },
      },
    ],
    inclusions: [{ type: String }],
    exclusions: [{ type: String }],
    cancellationPolicy: { type: String, required: true },
    pricePerPersonPaise: { type: Number, required: true, min: 0, index: true },
    originalPricePaise: { type: Number, min: 0 },
    taxPercent: { type: Number, default: 5 },
    rating: { type: Number, default: 4.6, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    isTrending: { type: Boolean, default: false, index: true },
    isFeaturedDeal: { type: Boolean, default: false },
    availableSlots: { type: Number, default: 20, min: 0 },
    isDemoInventory: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true, index: true },
    deletedAt: { type: Date },
  },
  { timestamps: true }
);

holidayPackageSchema.index({ isTrending: 1, pricePerPersonPaise: 1 });
holidayPackageSchema.index({ isActive: 1, isTrending: -1, rating: -1 });
holidayPackageSchema.index({ destinationSlug: 1, isActive: 1 });

export const DestinationCategory: Model<IDestinationCategory> =
  mongoose.models.DestinationCategory ||
  mongoose.model<IDestinationCategory>('DestinationCategory', destinationCategorySchema);
export const Destination: Model<IDestination> =
  mongoose.models.Destination || mongoose.model<IDestination>('Destination', destinationSchema);
export const Flight: Model<IFlight> = mongoose.models.Flight || mongoose.model<IFlight>('Flight', flightSchema);
export const Hotel: Model<IHotel> = mongoose.models.Hotel || mongoose.model<IHotel>('Hotel', hotelSchema);
export const HotelRoom: Model<IHotelRoom> =
  mongoose.models.HotelRoom || mongoose.model<IHotelRoom>('HotelRoom', hotelRoomSchema);
export const Train: Model<ITrain> = mongoose.models.Train || mongoose.model<ITrain>('Train', trainSchema);
export const Bus: Model<IBus> = mongoose.models.Bus || mongoose.model<IBus>('Bus', busSchema);
export const BusSeat: Model<IBusSeat> = mongoose.models.BusSeat || mongoose.model<IBusSeat>('BusSeat', busSeatSchema);
export const Cab: Model<ICab> = mongoose.models.Cab || mongoose.model<ICab>('Cab', cabSchema);
export const HolidayPackage: Model<IHolidayPackage> =
  mongoose.models.HolidayPackage || mongoose.model<IHolidayPackage>('HolidayPackage', holidayPackageSchema);
