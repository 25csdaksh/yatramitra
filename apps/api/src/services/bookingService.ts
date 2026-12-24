import type { CreateBookingInput } from '@yatra-mitra/shared';
import { rupeesToPaise } from '@yatra-mitra/shared';
import {
  Booking,
  BookingPassenger,
  Bus,
  BusSeat,
  Cab,
  Coupon,
  Flight,
  HolidayPackage,
  Hotel,
  HotelRoom,
  Notification,
  Train,
  type IBooking,
} from '../models/index.js';
import { generateBookingReference } from '../utils/crypto.js';
import { Errors } from '../utils/errors.js';
import { getDateRangeKeys } from './travelProviders.js';

export async function validateAndCalculateCoupon(params: {
  code?: string;
  bookingType: string;
  baseAndTaxesPaise: number;
}): Promise<{ discountPaise: number; couponCode?: string }> {
  if (!params.code) return { discountPaise: 0 };
  const code = params.code.trim().toUpperCase();
  const now = new Date();
  const coupon = await Coupon.findOne({
    code,
    isActive: true,
    validFrom: { $lte: now },
    validUntil: { $gte: now },
  }).lean();

  if (!coupon) {
    throw Errors.badRequest(`Coupon "${code}" is invalid or expired.`);
  }
  if (coupon.usedCount >= coupon.usageLimit) {
    throw Errors.badRequest(`Coupon "${code}" has reached its usage limit.`);
  }
  if (!coupon.applicableTypes.includes(params.bookingType as never)) {
    throw Errors.badRequest(`Coupon "${code}" does not apply to ${params.bookingType} bookings.`);
  }
  if (params.baseAndTaxesPaise < coupon.minBookingPaise) {
    throw Errors.badRequest(
      `Minimum booking amount of ₹${Math.round(coupon.minBookingPaise / 100).toLocaleString('en-IN')} required for "${code}".`
    );
  }

  let discountPaise =
    coupon.discountType === 'percentage'
      ? Math.round((params.baseAndTaxesPaise * coupon.discountValue) / 100)
      : coupon.discountValue;

  if (coupon.maxDiscountPaise && discountPaise > coupon.maxDiscountPaise) {
    discountPaise = coupon.maxDiscountPaise;
  }
  discountPaise = Math.min(discountPaise, params.baseAndTaxesPaise);
  return { discountPaise, couponCode: coupon.code };
}

export async function reserveCouponAtomically(params: {
  code?: string;
  bookingType: string;
  baseAndTaxesPaise: number;
}): Promise<{ discountPaise: number; couponCode?: string }> {
  const { discountPaise, couponCode } = await validateAndCalculateCoupon(params);
  if (!couponCode) return { discountPaise: 0 };

  const now = new Date();
  const reserved = await Coupon.findOneAndUpdate(
    {
      code: couponCode,
      isActive: true,
      validFrom: { $lte: now },
      validUntil: { $gte: now },
      $expr: { $lt: ['$usedCount', '$usageLimit'] },
    },
    { $inc: { usedCount: 1 } },
    { new: true }
  );

  if (!reserved) {
    throw Errors.conflict(`Coupon "${couponCode}" has just reached its usage limit.`);
  }
  return { discountPaise, couponCode };
}

export async function createAtomicBooking(userId: string, input: CreateBookingInput): Promise<IBooking> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.travelDate) || Number.isNaN(Date.parse(input.travelDate))) {
    throw Errors.badRequest('Travel date must be a valid YYYY-MM-DD date.');
  }
  if (input.returnDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.returnDate) || Number.isNaN(Date.parse(input.returnDate))) {
      throw Errors.badRequest('Return date must be a valid YYYY-MM-DD date.');
    }
    if (input.returnDate < input.travelDate) {
      throw Errors.badRequest('Return date cannot be earlier than travel date.');
    }
  }
  // Server-side authoritative pricing & atomic inventory reservation
  let baseAmountPaise = 0;
  let taxesAndFeesPaise = 0;
  let itemSnapshot: IBooking['itemSnapshot'] = {
    title: 'Travel Booking',
    provider: 'demo',
    isDemoInventory: true,
  };
  let rollbackInventory: (() => Promise<void>) | null = null;

  if (input.bookingType === 'flight') {
    const flight = await Flight.findOne({ _id: input.itemId, isActive: true, deletedAt: { $exists: false } });
    if (!flight) throw Errors.notFound('Selected flight not found.');
    const fareCode = input.subItemId ?? flight.fareOptions[0]?.code;
    const fare = flight.fareOptions.find((f) => f.code === fareCode);
    if (!fare) throw Errors.badRequest('Selected fare option is not available.');
    const paxCount = input.passengers.length;

    // Atomic seat decrement
    const reserved = await Flight.findOneAndUpdate(
      {
        _id: flight._id,
        fareOptions: { $elemMatch: { code: fare.code, seatsAvailable: { $gte: paxCount } } },
      },
      { $inc: { 'fareOptions.$.seatsAvailable': -paxCount } },
      { new: true }
    );
    if (!reserved) {
      throw Errors.conflict('Not enough seats remaining on this flight fare.');
    }
    rollbackInventory = async () => {
      await Flight.updateOne(
        { _id: flight._id, 'fareOptions.code': fare.code },
        { $inc: { 'fareOptions.$.seatsAvailable': paxCount } }
      );
    };

    const tripMult = input.tripType === 'round_trip' ? 2 : 1;
    baseAmountPaise = fare.pricePaise * paxCount * tripMult;
    taxesAndFeesPaise = fare.taxesPaise * paxCount * tripMult;
    itemSnapshot = {
      title: `${flight.airline} ${flight.flightNumber} (${flight.originCode} → ${flight.destinationCode})`,
      subtitle: `${fare.name} · ${flight.departureTime} – ${flight.arrivalTime} · ${flight.stops === 0 ? 'Non-stop' : `${flight.stops} stop`}`,
      provider: flight.provider,
      origin: flight.originCity,
      destination: flight.destinationCity,
      referenceCode: flight.flightNumber,
      isDemoInventory: flight.isDemoInventory,
    };
  } else if (input.bookingType === 'hotel') {
    const hotel = await Hotel.findOne({ _id: input.itemId, isActive: true, deletedAt: { $exists: false } });
    if (!hotel) throw Errors.notFound('Selected hotel not found.');
    if (!input.subItemId) throw Errors.badRequest('Please select a room type.');
    const room = await HotelRoom.findOne({ _id: input.subItemId, hotelId: hotel._id, isActive: true });
    if (!room) throw Errors.notFound('Selected room type not found.');

    const dateKeys = getDateRangeKeys(input.travelDate, input.returnDate);
    if (dateKeys.length === 0) throw Errors.badRequest('Valid check-in date is required.');
    const roomsQty = Math.max(1, input.quantity);

    // Atomic per-date capacity check & increment (prevents concurrent double booking)
    const capacityFilter: Record<string, unknown> = { _id: room._id, isActive: true };
    const incObj: Record<string, number> = {};
    for (const dKey of dateKeys) {
      capacityFilter.$and = [
        ...((capacityFilter.$and as unknown[]) ?? []),
        {
          $or: [
            { [`bookedUnitsByDate.${dKey}`]: { $exists: false } },
            { [`bookedUnitsByDate.${dKey}`]: { $lte: room.totalUnits - roomsQty } },
          ],
        },
      ];
      incObj[`bookedUnitsByDate.${dKey}`] = roomsQty;
    }

    const reservedRoom = await HotelRoom.findOneAndUpdate(capacityFilter, { $inc: incObj }, { new: true });
    if (!reservedRoom) {
      throw Errors.conflict('Selected room is sold out for one or more nights in your date range.');
    }

    rollbackInventory = async () => {
      const decObj: Record<string, number> = {};
      for (const dKey of dateKeys) decObj[`bookedUnitsByDate.${dKey}`] = -roomsQty;
      await HotelRoom.updateOne({ _id: room._id }, { $inc: decObj });
    };

    const nights = dateKeys.length;
    baseAmountPaise = room.pricePerNightPaise * nights * roomsQty;
    taxesAndFeesPaise = Math.round((baseAmountPaise * room.taxPercent) / 100);
    itemSnapshot = {
      title: `${hotel.name} — ${room.name}`,
      subtitle: `${hotel.city}, ${hotel.state} · ${nights} night(s), ${roomsQty} room(s)`,
      imageUrl: hotel.images[0],
      provider: hotel.provider,
      destination: hotel.city,
      isDemoInventory: hotel.isDemoInventory,
    };
  } else if (input.bookingType === 'train') {
    const train = await Train.findOne({ _id: input.itemId, isActive: true });
    if (!train) throw Errors.notFound('Selected train not found.');
    const classCode = input.subItemId ?? train.classes[0]?.classCode;
    const cls = train.classes.find((c) => c.classCode === classCode);
    if (!cls) throw Errors.badRequest('Selected travel class is unavailable.');
    const paxCount = input.passengers.length;

    const reserved = await Train.findOneAndUpdate(
      { _id: train._id, classes: { $elemMatch: { classCode: cls.classCode, availableSeats: { $gte: paxCount } } } },
      { $inc: { 'classes.$.availableSeats': -paxCount } },
      { new: true }
    );
    if (!reserved) {
      throw Errors.conflict('Not enough demo seats available in this train class.');
    }
    rollbackInventory = async () => {
      await Train.updateOne(
        { _id: train._id, 'classes.classCode': cls.classCode },
        { $inc: { 'classes.$.availableSeats': paxCount } }
      );
    };

    baseAmountPaise = cls.farePaise * paxCount;
    taxesAndFeesPaise = Math.round(baseAmountPaise * 0.05);
    itemSnapshot = {
      title: `${train.trainName} (${train.trainNumber})`,
      subtitle: `${train.originCode} → ${train.destinationCode} · ${cls.className} (${cls.classCode}) · DEMO ONLY`,
      provider: train.provider,
      origin: train.originCity,
      destination: train.destinationCity,
      referenceCode: train.trainNumber,
      isDemoInventory: true,
    };
  } else if (input.bookingType === 'bus') {
    const bus = await Bus.findOne({ _id: input.itemId, isActive: true });
    if (!bus) throw Errors.notFound('Selected bus not found.');
    const seats = input.seatNumbers ?? [];
    if (seats.length === 0 || seats.length !== input.passengers.length) {
      throw Errors.badRequest('Please select one seat per passenger.');
    }
    const uniqueSeats = [...new Set(seats)];
    if (uniqueSeats.length !== seats.length) {
      throw Errors.badRequest('Duplicate seat selections are not allowed.');
    }

    const seatDocs = await BusSeat.find({ busId: bus._id, seatNumber: { $in: uniqueSeats } }).lean();
    if (seatDocs.length !== uniqueSeats.length) {
      throw Errors.badRequest('One or more selected seats do not exist on this bus.');
    }

    // Gender restriction validation
    for (let i = 0; i < uniqueSeats.length; i++) {
      const seatDoc = seatDocs.find((s) => s.seatNumber === uniqueSeats[i]);
      const pax = input.passengers[i];
      if (seatDoc?.genderRestriction === 'female_only' && pax?.gender !== 'female') {
        throw Errors.badRequest(`Seat ${seatDoc.seatNumber} is reserved for female passengers only.`);
      }
      if (seatDoc?.genderRestriction === 'male_only' && pax?.gender !== 'male') {
        throw Errors.badRequest(`Seat ${seatDoc.seatNumber} is reserved for male passengers only.`);
      }
    }

    const dateKey = input.travelDate.slice(0, 10);
    // Atomically claim each seat via conditional update; rollback all claimed seats if any conflict
    const claimedSeatNumbers: string[] = [];
    try {
      for (const seatNo of uniqueSeats) {
        const claimed = await BusSeat.findOneAndUpdate(
          { busId: bus._id, seatNumber: seatNo, reservedDates: { $ne: dateKey } },
          { $addToSet: { reservedDates: dateKey } },
          { new: true }
        );
        if (!claimed) {
          throw Errors.conflict(`Seat ${seatNo} has already been booked for ${dateKey}. Please choose another seat.`);
        }
        claimedSeatNumbers.push(seatNo);
      }
    } catch (err) {
      if (claimedSeatNumbers.length > 0) {
        await BusSeat.updateMany(
          { busId: bus._id, seatNumber: { $in: claimedSeatNumbers } },
          { $pull: { reservedDates: dateKey } }
        );
      }
      throw err;
    }

    rollbackInventory = async () => {
      await BusSeat.updateMany(
        { busId: bus._id, seatNumber: { $in: claimedSeatNumbers } },
        { $pull: { reservedDates: dateKey } }
      );
    };

    baseAmountPaise = seatDocs.reduce((sum, s) => sum + s.farePaise, 0);
    taxesAndFeesPaise = Math.round((baseAmountPaise * bus.taxPercent) / 100);
    itemSnapshot = {
      title: `${bus.operatorName} — ${bus.busName}`,
      subtitle: `${bus.originCity} → ${bus.destinationCity} · Seats: ${uniqueSeats.join(', ')}`,
      provider: bus.provider,
      origin: bus.originCity,
      destination: bus.destinationCity,
      referenceCode: bus.busNumber,
      isDemoInventory: bus.isDemoInventory,
    };
  } else if (input.bookingType === 'cab') {
    const cab = await Cab.findOne({ _id: input.itemId, isActive: true });
    if (!cab) throw Errors.notFound('Selected cab not found.');
    const km = Math.max(10, input.estimatedDistanceKm ?? 45);
    const isRound = input.tripType === 'round_trip';
    const billableKm = isRound ? Math.max(cab.minKmPerDay, km * 2) : km;
    const distanceFarePaise = billableKm * cab.perKmRatePaise;
    const driverAllowance = billableKm >= 120 ? cab.driverAllowancePerDayPaise : 0;
    baseAmountPaise = cab.baseFarePaise + distanceFarePaise + driverAllowance;
    taxesAndFeesPaise = Math.round(baseAmountPaise * 0.05);
    itemSnapshot = {
      title: `${cab.vehicleType.toUpperCase()} — ${cab.modelName}`,
      subtitle: `${input.pickupLocation ?? 'City Pickup'} → ${input.dropLocation ?? 'Destination'} (${billableKm} km)`,
      provider: cab.provider,
      origin: input.pickupLocation,
      destination: input.dropLocation,
      meta: { driverName: cab.driverDemoName, driverPhone: cab.driverDemoPhoneMasked },
      isDemoInventory: cab.isDemoInventory,
    };
  } else if (input.bookingType === 'package') {
    const pkg = await HolidayPackage.findOne({ _id: input.itemId, isActive: true, deletedAt: { $exists: false } });
    if (!pkg) throw Errors.notFound('Selected holiday package not found.');
    const travellers = Math.max(1, input.passengers.length);

    const reserved = await HolidayPackage.findOneAndUpdate(
      { _id: pkg._id, availableSlots: { $gte: travellers } },
      { $inc: { availableSlots: -travellers } },
      { new: true }
    );
    if (!reserved) {
      throw Errors.conflict('Not enough package slots available.');
    }
    rollbackInventory = async () => {
      await HolidayPackage.updateOne({ _id: pkg._id }, { $inc: { availableSlots: travellers } });
    };

    baseAmountPaise = pkg.pricePerPersonPaise * travellers;
    taxesAndFeesPaise = Math.round((baseAmountPaise * pkg.taxPercent) / 100);
    itemSnapshot = {
      title: pkg.title,
      subtitle: `${pkg.destinationName} · ${pkg.durationDays}D / ${pkg.durationNights}N · ${travellers} traveller(s)`,
      imageUrl: pkg.imageUrl,
      provider: 'demo',
      destination: pkg.destinationName,
      isDemoInventory: pkg.isDemoInventory,
    };
  } else {
    throw Errors.badRequest('Unsupported booking type.');
  }

  let reservedCouponCode: string | undefined;
  try {
    const { discountPaise, couponCode } = await reserveCouponAtomically({
      code: input.couponCode,
      bookingType: input.bookingType,
      baseAndTaxesPaise: baseAmountPaise + taxesAndFeesPaise,
    });
    reservedCouponCode = couponCode;

    const totalAmountPaise = Math.max(rupeesToPaise(1), baseAmountPaise + taxesAndFeesPaise - discountPaise);

    const booking = await Booking.create({
      bookingReference: generateBookingReference(input.bookingType),
      userId,
      bookingType: input.bookingType,
      itemId: input.itemId,
      subItemId: input.subItemId,
      status: 'pending_payment',
      paymentStatus: 'created',
      travelDate: input.travelDate,
      returnDate: input.returnDate,
      quantity: input.quantity,
      seatNumbers: input.seatNumbers ?? [],
      boardingPoint: input.boardingPoint,
      droppingPoint: input.droppingPoint,
      pickupLocation: input.pickupLocation,
      dropLocation: input.dropLocation,
      estimatedDistanceKm: input.estimatedDistanceKm,
      tripType: input.tripType,
      specialRequests: input.specialRequests,
      contactEmail: input.contactEmail,
      contactPhone: input.contactPhone,
      itemSnapshot,
      pricing: {
        baseAmountPaise,
        taxesAndFeesPaise,
        discountPaise,
        totalAmountPaise,
        currency: 'INR',
        couponCode,
      },
    });

      await BookingPassenger.insertMany(
      input.passengers.map((p, idx) => ({
        bookingId: booking._id,
        fullName: p.fullName,
        age: p.age,
        gender: p.gender,
        seatNumber: input.seatNumbers?.[idx] ?? p.seatNumber,
        idType: p.idType ?? 'none',
        idNumberLast4: p.idNumberLast4,
      }))
    );

    await Notification.create({
      userId,
      title: 'Booking created — awaiting payment',
      message: `Reference ${booking.bookingReference} (${itemSnapshot.title}) is reserved temporarily. Complete payment to confirm.`,
      type: 'booking',
      link: `/dashboard/bookings`,
    });

    return booking;
  } catch (err) {
    if (reservedCouponCode) {
      await Coupon.updateOne({ code: reservedCouponCode, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });
    }
    if (rollbackInventory) {
      await rollbackInventory();
    }
    throw err;
  }
}

export async function releaseBookingInventory(booking: IBooking): Promise<void> {
  if (booking.bookingType === 'flight' && booking.subItemId) {
    const paxCount = await BookingPassenger.countDocuments({ bookingId: booking._id });
    await Flight.updateOne(
      { _id: booking.itemId, 'fareOptions.code': booking.subItemId },
      { $inc: { 'fareOptions.$.seatsAvailable': paxCount } }
    );
  } else if (booking.bookingType === 'hotel' && booking.subItemId) {
    const dateKeys = getDateRangeKeys(booking.travelDate, booking.returnDate);
    const decObj: Record<string, number> = {};
    for (const dKey of dateKeys) decObj[`bookedUnitsByDate.${dKey}`] = -booking.quantity;
    await HotelRoom.updateOne({ _id: booking.subItemId }, { $inc: decObj });
  } else if (booking.bookingType === 'train' && booking.subItemId) {
    const paxCount = await BookingPassenger.countDocuments({ bookingId: booking._id });
    await Train.updateOne(
      { _id: booking.itemId, 'classes.classCode': booking.subItemId },
      { $inc: { 'classes.$.availableSeats': paxCount } }
    );
  } else if (booking.bookingType === 'bus' && booking.seatNumbers.length > 0) {
    await BusSeat.updateMany(
      { busId: booking.itemId, seatNumber: { $in: booking.seatNumbers } },
      { $pull: { reservedDates: booking.travelDate.slice(0, 10) } }
    );
  } else if (booking.bookingType === 'package') {
    const paxCount = await BookingPassenger.countDocuments({ bookingId: booking._id });
    await HolidayPackage.updateOne({ _id: booking.itemId }, { $inc: { availableSlots: paxCount } });
  }
}
