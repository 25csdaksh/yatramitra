# Database Design — YatraMitra (MongoDB Atlas + Mongoose)

**Version:** 1.0 (Phase 0 Blueprint)

---

## 1. Core Data Modeling Principles

1. **Integer Minor Units for Money:** All monetary amounts (INR paise, USD cents, etc.) are stored as `Number` (64-bit integer safe up to $9 \times 10^{15}$) in minor units (`amountMinor`, `baseAmountMinor`, `taxAmountMinor`). Floating-point rupees are never stored.
2. **Immutable Historical Snapshots:** When a `Booking`, `Payment`, or `Invoice` is created, all referenced destination titles, offer/coupon terms, inventory item details, and tax rates are **deep-copied into immutable snapshot subdocuments** (`itemsSnapshot`, `pricingSnapshot`, `travellerSnapshot`). Future edits or deletions of `Destination`, `Offer`, or `Coupon` records NEVER alter historical financial records.
3. **Decoupled Payment & Reservation Statuses:** `Booking` tracks `paymentStatus` separately from `providerReservationStatus`.
4. **No Unnecessary Duplication:** Catalog entities (`Destination`, `Category`, `Offer`) are referenced by `ObjectId` in `Trip` and `Favourite`, while transactional entities (`Booking`, `Invoice`) use snapshots only for point-in-time legal/financial integrity.
5. **Timestamps:** All collections enable `{ timestamps: true }` (`createdAt`, `updatedAt`).

---

## 2. Entity Specifications (22 Models)

### 2.1 `User`
- **Purpose:** Core identity, profile, role, and travel preferences.
- **Fields:**
  - `name` (`String`, required, 2–80 chars)
  - `email` (`String`, required, lowercase, trimmed)
  - `passwordHash` (`String`, required, `select: false`)
  - `role` (`Enum`: `user` | `admin` | `super_admin`, default `user`, required)
  - `permissions` (`[String]`, optional granular admin overrides)
  - `isEmailVerified` (`Boolean`, default `false`)
  - `emailVerificationTokenHash` (`String`, `select: false`)
  - `emailVerificationExpiresAt` (`Date`, `select: false`)
  - `passwordResetTokenHash` (`String`, `select: false`)
  - `passwordResetExpiresAt` (`Date`, `select: false`)
  - `status` (`Enum`: `active` | `suspended` | `deleted`, default `active`)
  - `phone` (`String`, optional, E.164 validated)
  - `avatarUrl` (`String`, optional)
  - `preferences` (`{ defaultCurrency: String, foodPreference: String, defaultInterests: [String], notificationSettings: { emailBooking: Boolean, emailPromo: Boolean, inApp: Boolean } }`)
  - `lastLoginAt` (`Date`)
- **Indexes & Unique:** `{ email: 1 }` (unique), `{ role: 1, status: 1 }`.
- **Ownership:** Self (profile) or `admin`/`super_admin`.

### 2.2 `Session`
- **Purpose:** Refresh token rotation, device tracking, and explicit session revocation.
- **Fields:**
  - `userId` (`ObjectId -> User`, required)
  - `refreshTokenHash` (`String`, required, SHA-256 hash)
  - `tokenFamilyId` (`String`, required, UUID for reuse detection)
  - `userAgent` (`String`, max 500)
  - `ipAddress` (`String`)
  - `expiresAt` (`Date`, required)
  - `revokedAt` (`Date`, nullable)
  - `revokedReason` (`String`, nullable)
- **Indexes:** `{ userId: 1, revokedAt: 1 }`, `{ refreshTokenHash: 1 }` (unique), `{ expiresAt: 1 }` (TTL index `expireAfterSeconds: 0`).
- **Ownership:** `userId === authUser.id`.

### 2.3 `Destination`
- **Purpose:** Curated India and International destinations.
- **Fields:**
  - `title` (`String`, required)
  - `slug` (`String`, required, lowercase)
  - `travelType` (`Enum`: `india` | `international`, required)
  - `country` (`String`, required)
  - `state` (`String`, optional)
  - `city` (`String`, required)
  - `summary` (`String`, required, max 300)
  - `description` (`String`, required)
  - `categoryIds` (`[ObjectId -> Category]`, required)
  - `heroImageUrl` (`String`, required)
  - `bestSeasons` (`[String]`, e.g., `["oct-mar"]`)
  - `avgDailyBudgetMinor` (`Number`, required, integer >= 0)
  - `currency` (`String`, default `INR`)
  - `coordinates` (`{ lat: Number, lng: Number }`)
  - `highlights` (`[String]`)
  - `ratingAverage` (`Number`, default `0`, 0–5)
  - `reviewCount` (`Number`, default `0`)
  - `isPopular` (`Boolean`, default `false`)
  - `isPublished` (`Boolean`, default `false`)
- **Indexes & Unique:** `{ slug: 1 }` (unique), `{ isPublished: 1, travelType: 1, isPopular: 1 }`, `{ categoryIds: 1 }`, text index on `(title, city, state, country, summary)`.
- **Ownership:** Public read (if `isPublished: true`); `admin`/`super_admin` write.

### 2.4 `Category`
- **Purpose:** Travel categories (Beaches, Mountains, Heritage, Spiritual, Wildlife, etc.).
- **Fields:** `name` (`String`, required), `slug` (`String`, required), `description` (`String`), `iconName` (`String`), `imageUrl` (`String`), `displayOrder` (`Number`, default `0`), `isActive` (`Boolean`, default `true`).
- **Indexes & Unique:** `{ slug: 1 }` (unique), `{ isActive: 1, displayOrder: 1 }`.

### 2.5 `Gallery`
- **Purpose:** High-resolution destination media assets.
- **Fields:** `destinationId` (`ObjectId -> Destination`, required), `title` (`String`, required), `imageUrl` (`String`, required), `altText` (`String`, required), `photographerCredit` (`String`), `tags` (`[String]`), `isFeatured` (`Boolean`, default `false`).
- **Indexes:** `{ destinationId: 1, isFeatured: -1 }`.

### 2.6 `Offer`
- **Purpose:** Promotional deals and seasonal campaigns.
- **Fields:** `title` (`String`, required), `slug` (`String`, required), `description` (`String`, required), `bannerImageUrl` (`String`), `couponCode` (`String`, optional), `destinationIds` (`[ObjectId -> Destination]`), `discountLabel` (`String`, required), `validFrom` (`Date`, required), `validTo` (`Date`, required), `isFeatured` (`Boolean`, default `false`), `isActive` (`Boolean`, default `true`).
- **Indexes & Unique:** `{ slug: 1 }` (unique), `{ isActive: 1, validFrom: 1, validTo: 1 }`.

### 2.7 `Trip`
- **Purpose:** Saved 10-step planner inputs and generated/customized itinerary.
- **Fields:**
  - `userId` (`ObjectId -> User`, required)
  - `title` (`String`, required)
  - `status` (`Enum`: `draft` | `generated` | `booked` | `archived`, default `draft`)
  - `plannerInput` (Required embedded object matching Steps 1–9: `travelType`, `destinationIds`, `customDestinationText`, `startDate`, `endDate`, `isFlexibleDates`, `travellers: { adults, children, infants }`, `budget: { mode, amountMinor, category, currency }`, `transportModes`, `accommodationTypes`, `foodPreference`, `interests`)
  - `itinerary` (`{ summary: String, days: [{ dayNumber: Number, title: String, activities: [{ timeSlot: String, title: String, description: String, estimatedCostMinor: Number }], notes: String }], budgetBreakdown: { stayMinor: Number, transportMinor: Number, foodMinor: Number, activitiesMinor: Number, bufferMinor: Number }, generatedBy: Enum('openai' | 'rule_based'), isIndicativeEstimate: Boolean }`)
- **Indexes:** `{ userId: 1, status: 1, updatedAt: -1 }`.
- **Ownership:** `userId === authUser.id`.

### 2.8 `Favourite`
- **Purpose:** User's saved destinations.
- **Fields:** `userId` (`ObjectId -> User`, required), `destinationId` (`ObjectId -> Destination`, required).
- **Indexes & Unique:** `{ userId: 1, destinationId: 1 }` (unique compound).
- **Ownership:** `userId === authUser.id`.

### 2.9 `RecentlyViewed`
- **Purpose:** Chronological destination view history per user.
- **Fields:** `userId` (`ObjectId -> User`, required), `destinationId` (`ObjectId -> Destination`, required), `viewedAt` (`Date`, required).
- **Indexes & Unique:** `{ userId: 1, destinationId: 1 }` (unique compound), `{ userId: 1, viewedAt: -1 }`.

### 2.10 `TravelConversation`
- **Purpose:** AI assistant & natural-language trip modification chat history.
- **Fields:** `userId` (`ObjectId -> User`, required), `tripId` (`ObjectId -> Trip`, optional), `language` (`String`, default `en`), `messages` (`[{ role: Enum('user'|'assistant'|'system'), content: String, provider: String, createdAt: Date }]`), `totalTokensUsed` (`Number`, default `0`).
- **Indexes:** `{ userId: 1, updatedAt: -1 }`, `{ tripId: 1 }`.
- **Ownership:** `userId === authUser.id`.

### 2.11 `Booking`
- **Purpose:** Transactional booking record with immutable snapshots and decoupled payment/provider statuses.
- **Fields:**
  - `bookingReference` (`String`, required, e.g., `YM-202612-849201`)
  - `userId` (`ObjectId -> User`, required)
  - `tripId` (`ObjectId -> Trip`, optional)
  - `bookingStatus` (`Enum`: `pending_payment` | `confirmed` | `cancellation_requested` | `cancelled` | `completed`, default `pending_payment`)
  - `paymentStatus` (`Enum`: `pending` | `authorized` | `paid` | `failed` | `refunded` | `partially_refunded`, default `pending`)
  - `providerReservationStatus` (`Enum`: `not_initiated` | `pending_confirmation` | `confirmed` | `failed` | `cancelled`, default `not_initiated`)
  - `currency` (`String`, default `INR`, required)
  - `pricingSnapshot` (`{ baseAmountMinor: Number, taxAmountMinor: Number, convenienceFeeMinor: Number, discountAmountMinor: Number, totalAmountMinor: Number, couponCode: String }`, required)
  - `itemsSnapshot` (`[{ category: String, title: String, providerName: String, isDemoData: Boolean, unitPriceMinor: Number, quantity: Number, lineTotalMinor: Number, metadata: Mixed }]`, required, min 1)
  - `travellersSnapshot` (`[{ fullName: String, age: Number, type: Enum('adult'|'child'|'infant'), gender: String }]`, required, min 1)
  - `contactDetails` (`{ name: String, email: String, phone: String }`, required)
  - `cancellationReason` (`String`, optional)
  - `cancelledAt` (`Date`, optional)
- **Indexes & Unique:** `{ bookingReference: 1 }` (unique), `{ userId: 1, createdAt: -1 }`, `{ bookingStatus: 1, paymentStatus: 1 }`.
- **Ownership:** `userId === authUser.id` or `admin`/`super_admin`.

### 2.12 `Payment`
- **Purpose:** Gateway order, signature verification, webhook idempotency, and refund ledger.
- **Fields:**
  - `bookingId` (`ObjectId -> Booking`, required)
  - `userId` (`ObjectId -> User`, required)
  - `provider` (`Enum`: `razorpay` | `mock`, required)
  - `providerOrderId` (`String`, required)
  - `providerPaymentId` (`String`, optional)
  - `amountMinor` (`Number`, required, integer > 0)
  - `currency` (`String`, default `INR`, required)
  - `status` (`Enum`: `created` | `authorized` | `captured` | `failed` | `refunded` | `partially_refunded`, default `created`)
  - `signatureVerified` (`Boolean`, default `false`)
  - `processedWebhookEventIds` (`[String]`, default `[]`) — ensures webhook idempotency
  - `refundedAmountMinor` (`Number`, default `0`)
  - `refundRecords` (`[{ providerRefundId: String, amountMinor: Number, status: String, reason: String, createdAt: Date }]`)
  - `failureReason` (`String`, optional)
- **Indexes & Unique:** `{ providerOrderId: 1 }` (unique), `{ providerPaymentId: 1 }` (sparse unique), `{ bookingId: 1 }`, `{ userId: 1, createdAt: -1 }`.

### 2.13 `Invoice`
- **Purpose:** Immutable tax/GST-ready invoice generated upon payment capture.
- **Fields:**
  - `invoiceNumber` (`String`, required, e.g., `INV-202612-000142`)
  - `bookingId` (`ObjectId -> Booking`, required)
  - `paymentId` (`ObjectId -> Payment`, required)
  - `userId` (`ObjectId -> User`, required)
  - `billingSnapshot` (`{ name: String, email: String, phone: String }`, required)
  - `lineItemsSnapshot` (`[{ description: String, amountMinor: Number }]`, required)
  - `taxBreakupSnapshot` (`{ gstRatePercent: Number, taxAmountMinor: Number }`, required)
  - `totalAmountMinor` (`Number`, required)
  - `currency` (`String`, default `INR`)
  - `issuedAt` (`Date`, required)
- **Indexes & Unique:** `{ invoiceNumber: 1 }` (unique), `{ bookingId: 1 }` (unique), `{ userId: 1, issuedAt: -1 }`.

### 2.14 `Coupon`
- **Purpose:** Discount codes and validation rules.
- **Fields:** `code` (`String`, required, uppercase), `discountType` (`Enum`: `percentage` | `flat_minor`, required), `discountValue` (`Number`, required), `maxDiscountMinor` (`Number`, optional), `minOrderMinor` (`Number`, default `0`), `validFrom` (`Date`, required), `validTo` (`Date`, required), `usageLimitTotal` (`Number`), `usageCount` (`Number`, default `0`), `perUserLimit` (`Number`, default `1`), `isActive` (`Boolean`, default `true`).
- **Indexes & Unique:** `{ code: 1 }` (unique), `{ isActive: 1, validFrom: 1, validTo: 1 }`.

### 2.15 `Notification`
- **Purpose:** In-app notification inbox.
- **Fields:** `userId` (`ObjectId -> User`, required), `type` (`Enum`: `booking` | `payment` | `cancellation` | `refund` | `reminder` | `system`, required), `title` (`String`, required), `message` (`String`, required), `actionUrl` (`String`), `isRead` (`Boolean`, default `false`), `readAt` (`Date`).
- **Indexes:** `{ userId: 1, isRead: 1, createdAt: -1 }`.

### 2.16 `BackgroundJob`
- **Purpose:** Persistent async job queue for emails, reminders, and invoice generation.
- **Fields:** `type` (`String`, required), `payload` (`Mixed`, required), `status` (`Enum`: `queued` | `processing` | `completed` | `failed` | `dead_letter`, default `queued`), `attempts` (`Number`, default `0`), `maxAttempts` (`Number`, default `3`), `runAt` (`Date`, default `Date.now`), `lastError` (`String`), `lockedAt` (`Date`).
- **Indexes:** `{ status: 1, runAt: 1 }`.

### 2.17 `AuditLog`
- **Purpose:** Immutable compliance and security trail.
- **Fields:** `actorId` (`ObjectId -> User`, nullable for system), `actorRole` (`String`, required), `action` (`String`, required, e.g., `BOOKING_REFUND_INITIATED`), `targetResource` (`String`, required), `targetId` (`String`), `ipAddress` (`String`), `requestId` (`String`), `changes` (`Mixed`), `status` (`Enum`: `success` | `failure`).
- **Indexes:** `{ actorId: 1, createdAt: -1 }`, `{ targetResource: 1, targetId: 1 }`, `{ createdAt: -1 }`.

### 2.18 `PlatformSetting`
- **Purpose:** Dynamic platform configuration managed by `super_admin`.
- **Fields:** `key` (`String`, required), `value` (`Mixed`, required), `description` (`String`), `updatedBy` (`ObjectId -> User`).
- **Indexes & Unique:** `{ key: 1 }` (unique).

### 2.19 `Review` *(Phase 11)*
- **Purpose:** Verified booking reviews and ratings (powers Home testimonials).
- **Fields:** `userId` (`ObjectId -> User`, required), `destinationId` (`ObjectId -> Destination`, required), `bookingId` (`ObjectId -> Booking`, required), `rating` (`Number`, 1–5, required), `title` (`String`), `comment` (`String`, required), `isVerifiedBooking` (`Boolean`, default `true`), `status` (`Enum`: `pending` | `approved` | `rejected`, default `pending`).
- **Indexes & Unique:** `{ bookingId: 1, destinationId: 1 }` (unique), `{ destinationId: 1, status: 1, createdAt: -1 }`.

### 2.20 `TravelProvider` *(Phase 7/9)*
- **Purpose:** Registry and health state of external/demo inventory providers.
- **Fields:** `code` (`String`, required), `name` (`String`, required), `categories` (`[String]`), `isDemo` (`Boolean`, default `false`), `isEnabled` (`Boolean`, default `true`), `circuitState` (`Enum`: `closed` | `open` | `half_open`, default `closed`), `lastHealthCheckAt` (`Date`), `avgLatencyMs` (`Number`).
- **Indexes & Unique:** `{ code: 1 }` (unique).

### 2.21 `GroupTrip` & 2.22 `GroupMember` *(Phase 12 Future Module)*
- **`GroupTrip`:** `tripId` (`ObjectId -> Trip`, required), `ownerId` (`ObjectId -> User`, required), `shareSlug` (`String`, required, unique), `isPublicReadOnly` (`Boolean`, default `false`), `allowMemberEdits` (`Boolean`, default `false`).
- **`GroupMember`:** `groupTripId` (`ObjectId -> GroupTrip`, required), `userId` (`ObjectId -> User`, optional until accepted), `invitedEmail` (`String`, required), `role` (`Enum`: `organizer` | `editor` | `viewer`), `inviteStatus` (`Enum`: `pending` | `accepted` | `declined`). Unique index on `{ groupTripId: 1, invitedEmail: 1 }`.
