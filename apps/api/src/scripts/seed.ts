import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import {
  Bus,
  BusSeat,
  Cab,
  Coupon,
  Destination,
  DestinationCategory,
  Flight,
  HolidayPackage,
  Hotel,
  HotelRoom,
  Review,
  SiteContent,
  SystemSetting,
  Train,
  User,
  UserProfile,
} from '../models/index.js';
import { hashPassword } from '../utils/crypto.js';
import {
  BUSES,
  CABS,
  COUPONS,
  DESTINATION_CATEGORIES,
  DESTINATIONS,
  FLIGHTS,
  HOLIDAY_PACKAGES,
  HOTELS,
  TRAINS,
} from './seedData.js';

export async function runSeed(): Promise<void> {
  logger.info('Seeding Yatra Mitra demo database...');

  // 1. Seed Users (idempotent)
  const usersToSeed = [
    {
      fullName: 'Yatra Mitra Super Admin',
      email: env.SEED_SUPER_ADMIN_EMAIL.toLowerCase(),
      password: env.SEED_SUPER_ADMIN_PASSWORD,
      role: 'super_admin' as const,
      city: 'Ahmedabad',
      state: 'Gujarat',
    },
    {
      fullName: 'Yatra Mitra Operations Admin',
      email: env.SEED_ADMIN_EMAIL.toLowerCase(),
      password: env.SEED_ADMIN_PASSWORD,
      role: 'admin' as const,
      city: 'Mumbai',
      state: 'Maharashtra',
    },
    {
      fullName: 'Aarav Desai',
      email: env.SEED_DEMO_USER_EMAIL.toLowerCase(),
      password: env.SEED_DEMO_USER_PASSWORD,
      role: 'customer' as const,
      city: 'Ahmedabad',
      state: 'Gujarat',
    },
  ];

  let demoUserId: string | null = null;

  for (const u of usersToSeed) {
    let existing = await User.findOne({ email: u.email });
    if (!existing) {
      const passwordHash = await hashPassword(u.password);
      existing = await User.create({
        fullName: u.fullName,
        email: u.email,
        passwordHash,
        role: u.role,
        isEmailVerified: true,
        isActive: true,
        preferredLanguage: 'en',
      });
      await UserProfile.create({
        userId: existing._id,
        city: u.city,
        state: u.state,
        country: 'India',
        preferredTravelStyle: 'budget',
      });
    }
    if (u.role === 'customer') demoUserId = String(existing._id);
  }

  // 2. Destination Categories
  for (const cat of DESTINATION_CATEGORIES) {
    await DestinationCategory.updateOne({ slug: cat.slug }, { $set: cat }, { upsert: true });
  }

  // 3. Destinations
  for (const dest of DESTINATIONS) {
    await Destination.updateOne({ slug: dest.slug }, { $set: dest }, { upsert: true });
  }

  // 4. Flights
  for (const flight of FLIGHTS) {
    await Flight.updateOne(
      { flightNumber: flight.flightNumber },
      { $setOnInsert: { ...flight, isDemoInventory: true, provider: 'demo', isActive: true } },
      { upsert: true }
    );
  }

  // 5. Hotels & Rooms
  for (const h of HOTELS) {
    const { rooms, ...hotelData } = h;
    await Hotel.updateOne(
      { slug: hotelData.slug },
      { $set: { ...hotelData, isDemoInventory: true, provider: 'demo', isActive: true } },
      { upsert: true }
    );
    const hotelDoc = await Hotel.findOne({ slug: hotelData.slug });
    if (hotelDoc) {
      for (const room of rooms) {
        await HotelRoom.updateOne(
          { hotelId: hotelDoc._id, name: room.name },
          { $setOnInsert: { ...room, hotelId: hotelDoc._id, isActive: true } },
          { upsert: true }
        );
      }
    }
  }

  // 6. Trains
  for (const t of TRAINS) {
    await Train.updateOne(
      { trainNumber: t.trainNumber },
      { $setOnInsert: { ...t, isDemoInventory: true, provider: 'demo', isActive: true } },
      { upsert: true }
    );
  }

  // 7. Buses & Interactive Seats (Lower 12 + Upper 12 with female-only seats)
  for (const b of BUSES) {
    await Bus.updateOne(
      { busNumber: b.busNumber },
      { $setOnInsert: { ...b, isDemoInventory: true, provider: 'demo', isActive: true } },
      { upsert: true }
    );
    const busDoc = await Bus.findOne({ busNumber: b.busNumber });
    if (busDoc) {
      const existingSeats = await BusSeat.countDocuments({ busId: busDoc._id });
      if (existingSeats === 0) {
        const seats = [];
        for (const deck of ['lower', 'upper'] as const) {
          for (let row = 1; row <= 4; row++) {
            for (let col = 1; col <= 3; col++) {
              const code = `${deck === 'lower' ? 'L' : 'U'}${row}${['A', 'B', 'C'][col - 1]}`;
              const isFemaleSeat = (deck === 'lower' && row === 1 && col === 1) || (deck === 'lower' && row === 2 && col === 1);
              seats.push({
                busId: busDoc._id,
                seatNumber: code,
                deck,
                row,
                column: col,
                seatType: b.busType === 'seater' ? 'seater' : 'sleeper',
                farePaise: deck === 'lower' ? b.farePaise : Math.round(b.farePaise * 0.95),
                genderRestriction: isFemaleSeat ? 'female_only' : 'none',
                reservedDates: [],
              });
            }
          }
        }
        await BusSeat.insertMany(seats);
      }
    }
  }

  // 8. Cabs
  for (const c of CABS) {
    await Cab.updateOne(
      { modelName: c.modelName, vehicleType: c.vehicleType },
      { $set: { ...c, isDemoInventory: true, provider: 'demo', isActive: true } },
      { upsert: true }
    );
  }

  // 9. Holiday Packages
  for (const pkg of HOLIDAY_PACKAGES) {
    await HolidayPackage.updateOne(
      { slug: pkg.slug },
      { $set: { ...pkg, isDemoInventory: true, isActive: true } },
      { upsert: true }
    );
  }

  // 10. Coupons
  for (const coupon of COUPONS) {
    await Coupon.updateOne({ code: coupon.code }, { $setOnInsert: coupon }, { upsert: true });
  }

  // 11. Sample Approved Testimonials / Reviews
  const reviewCount = await Review.countDocuments();
  if (reviewCount === 0 && demoUserId) {
    await Review.insertMany([
      {
        userId: demoUserId,
        userName: 'Priya Sharma · Pune',
        targetType: 'destination',
        targetId: 'kashmir',
        rating: 5,
        title: 'Realistic budgets made planning stress-free',
        comment: 'The AI Trip Planner flagged our original Gulmarg budget as tight and suggested a balanced 6-day plan including an emergency buffer. Everything was transparent in INR.',
        isApproved: true,
      },
      {
        userId: demoUserId,
        userName: 'Rohan Patel · Surat',
        targetType: 'destination',
        targetId: 'udaipur',
        rating: 5,
        title: 'Cleanest travel platform for family weekends',
        comment: 'Comparing Udaipur heritage havelis and bus seat restrictions took five minutes. Love seeing honest vegetarian dining notes inside our itinerary.',
        isApproved: true,
      },
      {
        userId: demoUserId,
        userName: 'Meera Nair · Kochi',
        targetType: 'destination',
        targetId: 'munnar',
        rating: 5,
        title: 'No hidden clutter or noisy banners',
        comment: 'Finally a travel platform that feels calm, trustworthy, and tailored to Indian travellers with Gujarati and Hindi support.',
        isApproved: true,
      },
    ]);
  }

  // 12. Site Content & Settings
  await SiteContent.updateOne(
    { key: 'homepage_hero' },
    {
      $setOnInsert: {
        key: 'homepage_hero',
        title: 'Explore More. Spend Smarter.',
        subtitle: 'Plan realistic trips across India with transparent budgets, verified workflows, and smart itineraries.',
        ctaLabel: 'Explore Destinations',
        ctaLink: '/destinations',
        isActive: true,
      },
    },
    { upsert: true }
  );

  await SystemSetting.updateOne(
    { key: 'demo_mode' },
    {
      $setOnInsert: {
        key: 'demo_mode',
        value: env.DEMO_MODE,
        description: 'Clearly flags demo travel inventory and test-mode payment adapters.',
      },
    },
    { upsert: true }
  );

  logger.info('Yatra Mitra seed completed successfully.');
}

// Allow direct CLI execution (`npm run seed -w @yatra-mitra/api`)
const isDirectRun = process.argv[1]?.includes('seed');
if (isDirectRun && !process.env.VITEST) {
  (async () => {
    await connectDatabase();
    await runSeed();
    await disconnectDatabase();
    process.exit(0);
  })().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}
