# System Architecture — YatraMitra

**Version:** 1.0 (Phase 0 Blueprint)

---

## 1. Architectural Style & Technology Stack

YatraMitra uses a **modular monolith backend + Single Page Application (SPA) frontend** organized in an **npm workspaces monorepo** written end-to-end in **TypeScript**.

### 1.1 Technology Choices & Justifications

| Layer | Technology | Justification |
| :--- | :--- | :--- |
| **Language** | **TypeScript** (Frontend, Backend, Shared) | Eliminates runtime shape mismatches between React forms, Express controllers, and Mongoose models. Enables shared Zod schemas in `shared/` as a single source of truth for API contracts and 10-step planner validation. |
| **Frontend Framework** | **React 19 + Vite** | React 19 provides modern concurrent rendering and form/transition primitives; Vite delivers sub-second HMR and optimized Rollup production chunks with automatic code splitting. |
| **Styling** | **Tailwind CSS v4** | CSS-first `@theme` configuration maps directly to YatraMitra's design tokens (`#123B2A`, `#F8F2E8`, `#D99B39`), zero runtime CSS-in-JS overhead, and small production CSS bundles. |
| **Routing & Server State** | **React Router + TanStack Query** | React Router handles nested layouts (Public, Dashboard, Admin) and route-level lazy loading; TanStack Query manages caching, background refetching, pagination, and optimistic updates cleanly. |
| **Analytics Charts** | **Recharts** | Composable React-native SVG charting for Admin revenue, booking funnel, and AI/provider telemetry without heavy Canvas/D3 boilerplate. |
| **Backend Runtime** | **Node.js (LTS 22+) + Express** | Mature ecosystem, first-class Razorpay/OpenAI/Resend SDK support, non-blocking I/O ideal for aggregating external travel/AI APIs. |
| **Database & ODM** | **MongoDB Atlas + Mongoose** | Document model naturally fits nested multi-day itineraries, flexible 10-step planner inputs, and immutable booking snapshots; Atlas provides managed backups, TLS, and horizontal sharding path. |
| **Validation** | **Zod** | Runtime schema validation + static TypeScript inference (`z.infer`), shared between frontend forms and backend request validators. |
| **Logging** | **Pino** | High-throughput structured JSON logging with request correlation IDs and automatic PII/secret redaction. |
| **Testing** | **Vitest + RTL (Frontend), `node:test` + Supertest (Backend), Playwright (E2E)** | Fast, native TypeScript/ESM test execution with minimal dependency bloat. |

---

## 2. Monorepo Structure

```text
yatramitra/
├── frontend/
│   └── src/
│       ├── app/                  # App shell, router, query client, providers
│       ├── assets/               # Static images, SVGs, brand marks
│       ├── components/           # Reusable UI primitives (Button, Card, Modal, Input)
│       ├── features/             # Domain modules (planner, ai, inventory, booking, auth, admin)
│       ├── hooks/                # Shared React hooks (useAuth, useDebounce, useMediaQuery)
│       ├── layouts/              # PublicLayout, DashboardLayout, AdminLayout, AuthLayout
│       ├── pages/                # Route-level page components
│       ├── services/             # Typed API client & endpoint wrappers
│       ├── styles/               # Tailwind v4 entry & theme tokens
│       ├── utils/                # Formatters (INR paise -> ₹), date helpers
│       └── tests/                # Frontend unit & component tests
│
├── backend/
│   └── src/
│       ├── config/               # Env validation (Zod), DB connection, logger, CORS
│       ├── models/               # Mongoose schemas & models (22 entities)
│       ├── controllers/          # Thin HTTP handlers (parse -> call service -> respond)
│       ├── services/             # Core business logic & transaction orchestration
│       ├── routes/               # Express v1 routers (/api/v1/*)
│       ├── middleware/           # Auth, RBAC, CSRF, rate-limit, error handler, request-id
│       ├── validators/           # Request-level Zod schemas
│       ├── providers/            # External adapters (AI, Inventory, Payment, Email, Media)
│       ├── jobs/                 # Background job runner & handlers (reminders, cleanup, emails)
│       ├── utils/                # AppError, asyncHandler, crypto, currency math
│       └── tests/                # Backend unit & integration tests
│
├── shared/
│   ├── constants/                # Enums (roles, statuses, currencies, planner options)
│   ├── schemas/                  # Shared Zod schemas (planner steps, auth, booking)
│   ├── types/                    # Shared TypeScript DTOs & API response envelopes
│   └── utils/                    # Pure helpers (minor-unit formatting, date validation)
│
├── docs/                         # Phase 0 architecture & planning blueprints
├── scripts/                      # DB seeders, index sync, health check scripts
├── .env.example
├── .gitignore
├── package.json                  # npm workspaces root
└── README.md
```

---

## 3. Provider-Independent Adapter Architecture

All external integrations sit behind TypeScript interfaces in `backend/src/providers/` so vendors can be swapped via environment configuration without touching business logic.

```
Controller -> Service -> Provider Interface (Port) -> Concrete Adapter (or Mock/Fallback)
```

### 3.1 AI Provider (`IAIProvider`)
- **Methods:** `generateItinerary(input)`, `modifyItinerary(trip, instruction)`, `chatAssistant(context, message)`, `recommendDestinations(preferences)`
- **Adapters:**
  - `OpenAIProvider`: Calls OpenAI Chat Completions with strict JSON schema / structured output and system guardrails (never fabricate live prices or availability).
  - `RuleBasedAIProvider`: Deterministic template & scoring engine using MongoDB `Destination` and `Category` data.
- **Resilience:** `AIService` wraps `OpenAIProvider` with timeout (`AI_REQUEST_TIMEOUT_MS`), circuit-breaker tracking, and automatic fallback to `RuleBasedAIProvider` on failure or when `AI_PROVIDER=rule_based`.

### 3.2 Travel Inventory Provider (`IInventoryProvider`)
- **Methods:** `searchHotels(query)`, `searchFlights(query)`, `searchTrains(query)`, `searchBuses(query)`, `searchLocalTransport(query)`, `searchActivities(query)`, `getItemDetails(category, externalId)`
- **Normalized Output:** Every item returns `{ id, category, title, providerName, isDemoData, priceMinor, currency, availabilityStatus, rating, metadata, fetchedAt }`.
- **Resilience:** Read-through cache (in-memory LRU in dev, Redis-backed in multi-instance prod) with configurable TTL (`INVENTORY_CACHE_TTL_SECONDS`), per-request timeouts, and bounded retries (max 2 retries with exponential backoff for idempotent GETs).

### 3.3 Payment Provider (`IPaymentProvider`)
- **Methods:** `createOrder(amountMinor, currency, receipt, notes)`, `verifyPaymentSignature(orderId, paymentId, signature)`, `verifyWebhookSignature(rawBody, signature)`, `initiateRefund(paymentId, amountMinor, notes)`
- **Adapters:**
  - `RazorpayProvider`: Official Razorpay Node SDK + HMAC-SHA256 verification.
  - `MockPaymentProvider`: Deterministic local simulator for development and automated tests.

### 3.4 Email Provider (`IEmailProvider`)
- **Methods:** `sendEmail({ to, subject, html, text, tags })`
- **Adapters:** `ResendEmailProvider` (production) and `ConsoleEmailProvider` (dev/test).

---

## 4. Key Data Flows

### 4.1 Guest-to-Authenticated Trip Planning Flow
1. Guest completes Steps 1–10 in `/planner`; state is persisted in `localStorage` and validated per step using shared Zod schemas.
2. On Step 10, Guest clicks **Generate Preview** -> `POST /api/v1/planner/preview` runs `AIService` (or rule-based fallback) and returns an indicative itinerary without writing a permanent `Trip` to MongoDB.
3. Guest clicks **Save Trip** -> Frontend detects unauthenticated state, opens Auth Modal / redirects to `/login?redirect=/planner`, preserving local draft.
4. After login/signup, frontend calls `POST /api/v1/trips` with the draft payload -> Trip is persisted in MongoDB under `userId`.

### 4.2 Booking & Payment Flow (Razorpay)
1. User selects trip/inventory items -> `POST /api/v1/bookings` creates `Booking` (`status: 'pending_payment'`, `providerReservationStatus: 'not_initiated'`) with **immutable snapshots** of pricing, items, and coupon.
2. `POST /api/v1/payments/orders` calls `RazorpayProvider.createOrder` with `amountMinor` (paise) and creates `Payment` (`status: 'created'`).
3. Frontend opens Razorpay Checkout -> On success, frontend calls `POST /api/v1/payments/verify` with `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature`.
4. Backend verifies HMAC-SHA256 signature, updates `Payment.status = 'captured'`, `Booking.paymentStatus = 'paid'`, enqueues `Invoice` generation & confirmation email, and initiates provider reservation workflow (`providerReservationStatus = 'pending_confirmation'`).
5. Razorpay Webhook (`POST /api/v1/webhooks/razorpay`) acts as the authoritative asynchronous reconciler with **event-level idempotency**.

---

## 5. Performance & Scalability Strategy (500+ Concurrent Users Target)

- **Database:** Compound indexes on all hot queries (`Trip(userId, createdAt)`, `Booking(userId, status)`, `Destination(isPublished, categoryIds, slug)`), projection-only queries for list views, cursor/page-based pagination (max 50 items/page), Mongoose connection pooling (`minPoolSize: 5`, `maxPoolSize: 20`).
- **Caching:**
  - Public catalog (`Destinations`, `Categories`, `Offers`) cached with `Cache-Control` headers + server-side TTL cache.
  - Inventory search results cached per normalized query hash (5 min TTL).
- **Frontend:** Route-level `React.lazy()` code splitting (Public, Dashboard, Admin chunks isolated), TanStack Query stale-while-revalidate caching, responsive WebP/AVIF images with `loading="lazy"`.
- **Background Processing:** Non-blocking `BackgroundJob` queue in MongoDB (emails, invoice PDF rendering, travel reminders, analytics rollups) so HTTP request threads stay fast.
- **Horizontal Scaling Path:** Stateless Express API servers (JWTs + MongoDB/Redis session store) allow running multiple Node instances behind a load balancer when traffic grows beyond initial 500+ concurrent users. *(Actual concurrency capacity will be validated via load testing in Phase 14 rather than assumed.)*
