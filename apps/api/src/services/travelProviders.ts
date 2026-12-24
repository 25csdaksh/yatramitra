import { env } from '../config/env.js';
import { Bus, BusSeat, Cab, Flight, Hotel, HotelRoom, Train } from '../models/index.js';
import { escapeRegex } from '../utils/response.js';

export interface ProviderMeta {
  provider: string;
  isDemoInventory: boolean;
  notice?: string;
}

export async function searchFlightsAdapter(params: {
  from?: string;
  to?: string;
  departureDate?: string;
  travelClass?: string;
  maxPricePaise?: number;
  airline?: string;
  nonStopOnly?: boolean;
  departureSlot?: string;
  maxDuration?: number;
  page: number;
  limit: number;
  sort?: string;
}) {
  // Future live provider hook:
  if (env.FLIGHT_PROVIDER === 'live' && process.env.AMADEUS_API_KEY) {
    // Live integration slot intentionally guarded until authorized carrier credentials exist.
    throw new Error('Live flight provider is not configured with authorized credentials.');
  }

  const filter: Record<string, unknown> = { isActive: true, deletedAt: { $exists: false } };
  if (params.from) {
    const rx = new RegExp(escapeRegex(params.from), 'i');
    filter.$or = [{ originCode: rx }, { originCity: rx }];
  }
  if (params.to) {
    const rx = new RegExp(escapeRegex(params.to), 'i');
    const toClause = { $or: [{ destinationCode: rx }, { destinationCity: rx }] };
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or as unknown[] }, toClause];
      delete filter.$or;
    } else {
      Object.assign(filter, toClause);
    }
  }
  if (params.airline) {
    filter.airline = new RegExp(escapeRegex(params.airline), 'i');
  }
  if (params.nonStopOnly) {
    filter.stops = 0;
  }
  if (params.maxDuration) {
    filter.durationMinutes = { $lte: params.maxDuration };
  }
  if (params.travelClass) {
    filter['fareOptions.cabinClass'] = params.travelClass;
  }
  if (params.maxPricePaise) {
    filter['fareOptions.pricePaise'] = { $lte: params.maxPricePaise };
  }
  if (params.departureSlot) {
    const slotMap: Record<string, [string, string]> = {
      early_morning: ['00:00', '05:59'],
      morning: ['06:00', '11:59'],
      afternoon: ['12:00', '17:59'],
      evening: ['18:00', '20:59'],
      night: ['21:00', '23:59'],
    };
    const range = slotMap[params.departureSlot];
    if (range) {
      filter.departureTime = { $gte: range[0], $lte: range[1] };
    }
  }

  let sortObj: Record<string, 1 | -1> = { 'fareOptions.0.pricePaise': 1 };
  if (params.sort === 'duration') sortObj = { durationMinutes: 1 };
  if (params.sort === 'departure') sortObj = { departureTime: 1 };
  if (params.sort === 'price_desc') sortObj = { 'fareOptions.0.pricePaise': -1 };

  const skip = (params.page - 1) * params.limit;
  const [items, total] = await Promise.all([
    Flight.find(filter).sort(sortObj).skip(skip).limit(params.limit).lean(),
    Flight.countDocuments(filter),
  ]);

  return {
    items,
    total,
    meta: {
      provider: 'demo',
      isDemoInventory: true,
      notice: 'Showing DEMO flight inventory. Live airline APIs are not connected.',
    } satisfies ProviderMeta,
  };
}

export async function searchHotelsAdapter(params: {
  destination?: string;
  minPricePaise?: number;
  maxPricePaise?: number;
  starRating?: number;
  minGuestRating?: number;
  propertyType?: string;
  amenity?: string;
  maxDistanceKm?: number;
  search?: string;
  page: number;
  limit: number;
  sort?: string;
}) {
  if (env.HOTEL_PROVIDER === 'live' && process.env.HOTEL_API_KEY) {
    throw new Error('Live hotel provider is not configured with authorized credentials.');
  }

  const filter: Record<string, unknown> = { isActive: true, deletedAt: { $exists: false } };
  if (params.destination) {
    const rx = new RegExp(escapeRegex(params.destination), 'i');
    filter.$or = [{ city: rx }, { state: rx }, { destinationSlug: rx }, { name: rx }];
  }
  if (params.search) {
    const rx = new RegExp(escapeRegex(params.search), 'i');
    const clause = { $or: [{ name: rx }, { city: rx }, { address: rx }, { description: rx }] };
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or as unknown[] }, clause];
      delete filter.$or;
    } else {
      Object.assign(filter, clause);
    }
  }
  if (params.minPricePaise !== undefined || params.maxPricePaise !== undefined) {
    const price: Record<string, number> = {};
    if (params.minPricePaise !== undefined) price.$gte = params.minPricePaise;
    if (params.maxPricePaise !== undefined) price.$lte = params.maxPricePaise;
    filter.startingPricePaise = price;
  }
  if (params.starRating) filter.starRating = { $gte: params.starRating };
  if (params.minGuestRating) filter.guestRating = { $gte: params.minGuestRating };
  if (params.propertyType) filter.propertyType = params.propertyType;
  if (params.amenity) filter.amenities = new RegExp(escapeRegex(params.amenity), 'i');
  if (params.maxDistanceKm) filter.distanceFromCenterKm = { $lte: params.maxDistanceKm };

  let sortObj: Record<string, 1 | -1> = { guestRating: -1, startingPricePaise: 1 };
  if (params.sort === 'price_asc') sortObj = { startingPricePaise: 1 };
  if (params.sort === 'price_desc') sortObj = { startingPricePaise: -1 };
  if (params.sort === 'stars') sortObj = { starRating: -1, guestRating: -1 };
  if (params.sort === 'distance') sortObj = { distanceFromCenterKm: 1 };

  const skip = (params.page - 1) * params.limit;
  const [items, total] = await Promise.all([
    Hotel.find(filter).sort(sortObj).skip(skip).limit(params.limit).lean(),
    Hotel.countDocuments(filter),
  ]);

  return { items, total, meta: { provider: 'demo', isDemoInventory: true } satisfies ProviderMeta };
}

export async function getHotelRoomsWithAvailability(hotelId: string, checkIn?: string, checkOut?: string) {
  const rooms = await HotelRoom.find({ hotelId, isActive: true }).lean();
  const nights = getDateRangeKeys(checkIn, checkOut);
  return rooms.map((room) => {
    const mapObj = (room.bookedUnitsByDate ?? {}) as Record<string, number>;
    let maxBooked = 0;
    for (const key of nights) {
      const booked = mapObj[key] ?? 0;
      if (booked > maxBooked) maxBooked = booked;
    }
    return {
      ...room,
      availableUnits: Math.max(0, room.totalUnits - maxBooked),
      nightsCount: Math.max(1, nights.length),
    };
  });
}

export function parseStrictCalendarDate(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return d;
}

export function getDateRangeKeys(checkIn?: string, checkOut?: string): string[] {
  if (!checkIn) return [];
  const start = parseStrictCalendarDate(checkIn.slice(0, 10));
  if (!start) return [];
  const end = checkOut ? parseStrictCalendarDate(checkOut.slice(0, 10)) : new Date(start.getTime() + 86400000);
  if (!end || end <= start) {
    return [start.toISOString().slice(0, 10)];
  }
  const keys: string[] = [];
  const cursor = new Date(start);
  let safety = 0;
  while (cursor < end && safety < 30) {
    keys.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    safety++;
  }
  return keys.length > 0 ? keys : [start.toISOString().slice(0, 10)];
}

export async function searchTrainsAdapter(params: {
  from?: string;
  to?: string;
  travelClass?: string;
  page: number;
  limit: number;
}) {
  const filter: Record<string, unknown> = { isActive: true };
  if (params.from) {
    const rx = new RegExp(escapeRegex(params.from), 'i');
    filter.$or = [{ originCode: rx }, { originCity: rx }];
  }
  if (params.to) {
    const rx = new RegExp(escapeRegex(params.to), 'i');
    const clause = { $or: [{ destinationCode: rx }, { destinationCity: rx }] };
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or as unknown[] }, clause];
      delete filter.$or;
    } else {
      Object.assign(filter, clause);
    }
  }
  if (params.travelClass) {
    filter['classes.classCode'] = params.travelClass;
  }

  const skip = (params.page - 1) * params.limit;
  const [items, total] = await Promise.all([
    Train.find(filter).sort({ departureTime: 1 }).skip(skip).limit(params.limit).lean(),
    Train.countDocuments(filter),
  ]);

  return {
    items,
    total,
    meta: {
      provider: 'demo',
      isDemoInventory: true,
      notice: 'DEMO railway schedule only. Yatra Mitra does not issue actual Indian Railways / IRCTC tickets.',
    } satisfies ProviderMeta,
  };
}

export async function searchBusesAdapter(params: {
  from?: string;
  to?: string;
  isAC?: boolean;
  busType?: string;
  operator?: string;
  maxPricePaise?: number;
  page: number;
  limit: number;
}) {
  const filter: Record<string, unknown> = { isActive: true };
  if (params.from) filter.originCity = new RegExp(escapeRegex(params.from), 'i');
  if (params.to) filter.destinationCity = new RegExp(escapeRegex(params.to), 'i');
  if (params.isAC !== undefined) filter.isAC = params.isAC;
  if (params.busType) filter.busType = params.busType;
  if (params.operator) filter.operatorName = new RegExp(escapeRegex(params.operator), 'i');
  if (params.maxPricePaise) filter.farePaise = { $lte: params.maxPricePaise };

  const skip = (params.page - 1) * params.limit;
  const [items, total] = await Promise.all([
    Bus.find(filter).sort({ farePaise: 1 }).skip(skip).limit(params.limit).lean(),
    Bus.countDocuments(filter),
  ]);
  return { items, total, meta: { provider: 'demo', isDemoInventory: true } satisfies ProviderMeta };
}

export async function getBusSeatsForDate(busId: string, journeyDate?: string) {
  const dateKey = journeyDate && /^\d{4}-\d{2}-\d{2}$/.test(journeyDate)
    ? journeyDate
    : new Date().toISOString().slice(0, 10);
  const seats = await BusSeat.find({ busId }).sort({ deck: 1, row: 1, column: 1 }).lean();
  return seats.map((s) => ({
    ...s,
    isReserved: (s.reservedDates ?? []).includes(dateKey),
    reservedDates: undefined,
  }));
}

export async function searchCabsAdapter(params: {
  tripType?: string;
  vehicleType?: string;
  pickupCity?: string;
  distanceKm?: number;
  page: number;
  limit: number;
}) {
  const filter: Record<string, unknown> = { isActive: true };
  if (params.tripType) filter.tripTypes = params.tripType;
  if (params.vehicleType) filter.vehicleType = params.vehicleType;
  if (params.pickupCity) {
    filter.citiesAvailable = new RegExp(escapeRegex(params.pickupCity), 'i');
  }
  const distanceKm = Math.max(10, params.distanceKm ?? 45);
  const skip = (params.page - 1) * params.limit;
  const [items, total] = await Promise.all([
    Cab.find(filter).sort({ baseFarePaise: 1 }).skip(skip).limit(params.limit).lean(),
    Cab.countDocuments(filter),
  ]);

  const enriched = items.map((cab) => {
    const isOutstation = params.tripType?.startsWith('outstation');
    const billableKm = isOutstation
      ? Math.max(cab.minKmPerDay, distanceKm * (params.tripType === 'outstation_round_trip' ? 2 : 1))
      : distanceKm;
    const distanceFarePaise = billableKm * cab.perKmRatePaise;
    const driverAllowancePaise = isOutstation ? cab.driverAllowancePerDayPaise : 0;
    const baseEstimatedPaise = cab.baseFarePaise + distanceFarePaise + driverAllowancePaise;
    const taxesPaise = Math.round(baseEstimatedPaise * 0.05);
    const estimatedDurationMinutes = Math.max(25, Math.round((billableKm / 45) * 60));

    return {
      ...cab,
      estimate: {
        distanceKm: billableKm,
        estimatedDurationMinutes,
        baseFarePaise: cab.baseFarePaise,
        distanceFarePaise,
        driverAllowancePaise,
        taxesPaise,
        totalEstimatedPaise: baseEstimatedPaise + taxesPaise,
      },
    };
  });

  return { items: enriched, total, meta: { provider: 'demo', isDemoInventory: true } satisfies ProviderMeta };
}
