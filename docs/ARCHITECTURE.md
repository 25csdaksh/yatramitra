# Architecture & System Design

## High-Level Overview

Yatra Mitra separates responsibilities into three TypeScript workspaces:

1. **`@yatra-mitra/shared`**: Single source of truth for Zod validation schemas, TypeScript DTOs, INR paise formatting helpers (`rupeesToPaise`, `formatINR`), enums, and English/Gujarati/Hindi translations.
2. **`@yatra-mitra/api`**: Versioned Express REST API (`/api/v1`) with strict Zod input validation, Mongoose ODM schemas, atomic reservation services, PDFKit document generation, provider adapters (travel inventory, payment, email, AI trip planner), Swagger/OpenAPI docs, Pino structured logging, and RBAC + audit logging.
3. **`@yatra-mitra/web`**: React 19 SPA powered by Vite, Tailwind CSS 4, React Router 7 (route-based lazy loading), TanStack Query, React Hook Form + Zod, Recharts analytics/budget charts, and Leaflet + OpenStreetMap maps.

## Monetary Representation

All monetary amounts in the database and API are stored and computed strictly as **integer paise** (`₹1 = 100 paise`). This eliminates floating-point rounding drift during coupon calculations, GST taxes, refunds, and invoice generation.

## Provider Adapter Architecture

- **Travel Inventory (`apps/api/src/services/travelProviders.ts`)**: Demo MongoDB adapters flag every response and snapshot with `isDemoInventory: true` and `provider: 'demo'`.
- **Payments (`apps/api/src/services/paymentProvider.ts`)**: Server-side order creation + timing-safe HMAC-SHA256 verification. Supports `demo` signed checkout and `razorpay` test/live mode via native `fetch`.
- **Email (`apps/api/src/services/emailProvider.ts`)**: `demo` logger mode and `brevo` REST v3 transactional adapter.
- **AI Trip Planner (`apps/api/src/services/aiPlannerService.ts`)**: Rule-based realistic budget/itinerary engine (`fallback`) with optional `gemini` enhancement when API key is present.

## Concurrency & Double-Booking Prevention

- **Hotels**: `HotelRoom.findOneAndUpdate` checks every night key in `bookedUnitsByDate.<YYYY-MM-DD>` atomically (`<= totalUnits - requestedRooms`) before incrementing.
- **Buses**: `BusSeat.findOneAndUpdate` atomically claims seats via `{ reservedDates: { $ne: dateKey } }` + `$addToSet`, with automatic rollback of already-claimed seats if any seat in a multi-seat booking conflicts.
- **Flights / Trains / Packages**: Atomic `$elemMatch` / `$gte` capacity checks with `$inc` decrement and automatic rollback on downstream error.
