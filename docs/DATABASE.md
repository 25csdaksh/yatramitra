# Database Schema Documentation

All collections reside in MongoDB (`yatra_mitra`). Monetary values use integer paise (`*Paise`).

## Collections (30 Models)

### Identity & Sessions
- `users`: Email (unique, indexed), bcrypt `passwordHash` (`select: false`), `role` (`customer | admin | super_admin`), lockout counters, verification & reset token SHA-256 hashes, `isActive`, soft delete `deletedAt`.
- `userprofiles`: Extended profile linked 1:1 to `users` via unique `userId`.
- `sessions`: Refresh token hash, `previousRefreshTokenHash` (reuse detection), `tokenId`, TTL-indexed `expiresAt`, revocation metadata.

### Catalog & Inventory
- `destinationcategories`: 8 vibe categories (`beaches`, `mountains`, `adventure`, `nature`, `historical`, `spiritual`, `wildlife`, `romantic`).
- `destinations`: Unique `slug`, text search index, `vibes`, `bestMonths`, coordinates, highlights, localFoods, realistic daily budget estimates.
- `flights`: Unique `flightNumber`, route index (`originCode`, `destinationCode`), embedded `fareOptions[]` with baggage, refundability, and atomic `seatsAvailable`.
- `hotels`: Unique `slug`, `destinationSlug`, star/guest ratings, coordinates, amenities, images.
- `hotelrooms`: Linked to `hotels`, `totalUnits`, per-date map `bookedUnitsByDate` for atomic overlap protection.
- `trains`: Unique `trainNumber`, demo classes (`SL`, `3A`, `2A`, `1A`, `CC`, `EC`), atomic seat counts.
- `buses`: Unique `busNumber`, operator, AC/type, boarding/dropping points.
- `busseats`: Unique `(busId, seatNumber)`, deck (`lower | upper`), `genderRestriction`, `reservedDates[]`.
- `cabs`: Vehicle types (`mini | sedan | suv | premium`), per-km rates, driver allowances, demo driver info.
- `holidaypackages`: Unique `slug`, categories, day-wise `itinerary[]`, inclusions/exclusions, `availableSlots`.

### Transactions & Auditability
- `bookings`: Unique `bookingReference`, `itemSnapshot` (immutable snapshot at booking time), `pricing` (base, taxes, discount, total in paise, coupon code), status lifecycle.
- `bookingpassengers`: Normalized passenger records linked to `bookings`.
- `payments`: Immutable `amountPaise`, `provider`, unique `providerOrderId`, sparse unique `providerPaymentId`, cryptographic signature, `verifiedAt`.
- `refunds`: Linked to booking & payment with approval workflow.
- `coupons`: Unique uppercase `code`, flat (paise) or percentage, min booking, usage limits, validity dates.
- `idempotencykeys`: Unique `(key, scope)` with TTL index preventing duplicate bookings and duplicate webhook processing.

### Planning & Engagement
- `trips`, `itineraries`, `reviews`, `favorites`, `notifications`, `supporttickets`, `auditlogs`, `newslettersubscribers`, `packagecustomizations`, `sitecontents`, `systemsettings`.
