# Yatra Mitra — Complete Travel Booking Platform

> **Your Journey. Your Budget. Your Way.**

Yatra Mitra is a full-stack, India-first travel booking platform built as an npm workspaces monorepo (`React 19`, `TypeScript`, `Vite`, `Tailwind CSS 4`, `Node.js`, `Express`, `MongoDB / Mongoose`, `Zod`, `TanStack Query`, `Recharts`, `Leaflet / OpenStreetMap`, and `PDFKit`).

---

## Core Modules

- **Homepage & Discovery**: Responsive navigation with English, Gujarati (`ગુજરાતી`), and Hindi (`हिन्दी`) switcher, hero multi-category search panel, 8 popular Indian destinations with authentic destination-specific photography, 8 vibe categories, trending packages, active coupon deals, AI planner showcase, testimonials, and newsletter signup.
- **Authentication & Security**: Registration, login, logout, email verification, forgot/reset password, password strength validation, refresh token rotation with reuse detection, HttpOnly cookies, signed double-submit CSRF protection, rate limiting, account lockout, and RBAC (`customer`, `admin`, `super_admin`).
- **Six Travel Categories** *(clearly flagged demo inventory until live carrier APIs are configured)*:
  - **Flights**: One-way / round-trip, adults/children/infants, class, price/airline/stops/time-slot/duration filters, fare options, passenger details, payment, PDF invoice.
  - **Hotels**: Destination/date/room search, budget/star/property/guest-rating/amenity filters, interactive OpenStreetMap location, atomic date-range room capacity reservation preventing double booking.
  - **Trains**: Demo schedule explorer clearly disclosing non-IRCTC status, class selection, and reservation flow.
  - **Buses**: Interactive lower/upper deck seat layout with female-only seat markers, boarding/dropping points, and atomic `$addToSet` seat locking.
  - **Cabs**: Local rental, airport transfer, outstation one-way/round-trip fare estimation with distance/duration breakdown and demo driver summary.
  - **Holiday Packages**: Filterable marketplace, side-by-side comparison modal, save favorites, customization requests, full day-wise itinerary, and online demo booking.
- **AI Smart Trip Planner**: Provider-independent architecture (Gemini adapter + rich rule-based fallback engine). Calculates integer-paise budget splits across transport, stay, food, activities, local travel, and emergency buffer; flags unrealistic budgets with lower-cost destination alternatives; supports day-level inline editing, regeneration, destination switching, and downloadable PDF export.
- **Customer Dashboard**: Overview, bookings (upcoming/past/cancelled), PDF invoices, cancellation & refund initiation, saved itineraries, favorites, payment history, refund tracker, notifications, support tickets, and profile settings.
- **Admin Dashboard**: Analytics KPIs & Recharts charts, user status management, booking management & formula-safe CSV export, refund completion, audited CRUD across all inventory collections, review moderation, support ticket resolution, and immutable audit logs.
- **OpenAPI / Swagger Documentation**: Interactive docs served at `http://localhost:5000/api/docs` (spec JSON at `/api/docs.json`).

---

## Monorepo Structure

```text
yatra-mitra/
├── apps/
│   ├── web/              # React 19 + Vite + Tailwind CSS 4 frontend
│   └── api/              # Express + TypeScript + Mongoose REST API (/api/v1)
├── packages/
│   ├── shared/           # Shared Zod schemas, TypeScript DTOs, INR helpers & i18n
│   └── config/           # Shared TypeScript base configs
├── docs/                 # Architecture, Database, API, Security & Deployment guides
├── .github/workflows/    # CI workflow (typecheck, lint, test, build)
├── .env.example          # Environment variable reference
├── render.yaml           # Render deployment manifest (API)
└── package.json          # npm workspaces root
```

---

## Quick Start (Local Development)

Requires **Node.js 22+** and **npm 10+**.

```bash
# 1. Install dependencies
npm install

# 2. Build shared package
npm run build:shared

# 3. Run API (uses in-memory MongoDB + auto-seeds demo data when MONGODB_URI is empty)
#    and Frontend concurrently
npm run dev
```

- **Frontend**: http://localhost:5173
- **API Base**: http://localhost:5000/api/v1
- **Health Check**: http://localhost:5000/api/v1/health
- **Swagger UI**: http://localhost:5000/api/docs

### Seeded Local Dev Accounts

> Rotate these credentials via environment variables before any hosted deployment.

| Role | Email | Default Dev Password |
| :--- | :--- | :--- |
| Super Admin | `superadmin@yatramitra.in` | `Super@Yatra2026!` |
| Admin | `admin@yatramitra.in` | `Admin@Yatra2026!` |
| Customer | `traveller@yatramitra.in` | `Travel@Yatra2026!` |

---

## Useful Commands

```bash
npm run typecheck     # Typecheck shared, api, and web
npm run lint          # Run ESLint across all source directories
npm run test          # Run backend integration tests (mongodb-memory-server) & frontend tests (Vitest)
npm run build         # Production build for shared, api, and web
npm run seed          # Manually run idempotent seed script against configured database
```

---

## Demo Mode & Free-Tier Integrations

Yatra Mitra runs out of the box with **zero paid keys**:
- **MongoDB**: Set `MONGODB_URI` for MongoDB Atlas free tier (M0 limits apply). If unset locally with `USE_MEMORY_DB=true`, an ephemeral in-memory MongoDB runs automatically.
- **Travel Carriers**: Flights, hotels, trains, buses, and cabs use clearly marked `demo` provider adapters. Real carrier/IRCTC tickets are never simulated as live bookings.
- **Payments**: Defaults to HMAC-verified `demo` test mode. Set `PAYMENT_PROVIDER=razorpay` along with `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` for Razorpay test/live mode.
- **Email**: Defaults to `demo` local log adapter. Configure `EMAIL_PROVIDER=brevo` + `BREVO_API_KEY` for Brevo transactional emails (subject to daily free-tier limits).
- **AI Planner**: Defaults to `fallback` rule-based smart planner. Optionally set `AI_PROVIDER=gemini` + `GEMINI_API_KEY`.

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), [docs/SECURITY.md](docs/SECURITY.md), [docs/DATABASE.md](docs/DATABASE.md), and [docs/API.md](docs/API.md) for complete operational guides.
