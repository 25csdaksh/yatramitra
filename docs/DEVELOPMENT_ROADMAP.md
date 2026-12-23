# Development Roadmap — YatraMitra (Phases 0–15)

**Version:** 1.0 (Phase 0 Blueprint)

---

## Phase Dependency Overview

`Phase 0` -> `Phase 1` -> `Phase 2` & `Phase 3` -> `Phase 4` -> `Phase 5` -> `Phase 6` -> `Phase 7` -> `Phase 8` -> `Phase 9` -> `Phase 10` -> `Phase 11` -> `Phase 12` -> `Phase 13` -> `Phase 14` -> `Phase 15`.

---

## Phase 0: Planning & Architecture *(Current)*
- **Scope:** Requirements engineering, system architecture, DB/API/Security/UI blueprints, roadmap, risk register.
- **Deliverables:** 10 docs in `docs/`, `README.md`, `.env.example`, `.gitignore`.
- **Completion Criteria:** All requirements cross-checked, zero unresolved conflicts, blueprint approved.

## Phase 1: Foundation & Design System
- **Dependencies:** Phase 0.
- **Scope:** Initialize npm workspaces (`frontend`, `backend`, `shared`), TypeScript configs, Tailwind v4 theme tokens (`#123B2A`, `#F8F2E8`, `#D99B39`), UI primitives (`Button`, `Input`, `Card`, `Modal`, `Skeleton`), Express app skeleton, MongoDB Atlas connection, Zod env validator, Pino logger, `/api/v1/health`.
- **DB Changes:** Connection pooling setup; `PlatformSetting` base schema.
- **API:** `GET /api/v1/health`.
- **Frontend:** Design system showcase route (dev only), layouts (`PublicLayout`, `AuthLayout`).
- **Testing:** Env validation tests, health endpoint integration test, UI primitive unit tests.
- **Completion:** Monorepo builds cleanly (`tsc --noEmit`), `/health` returns 200, lint/test pass.

## Phase 2: Public Website
- **Dependencies:** Phase 1.
- **Scope:** Public catalog & informational pages.
- **DB Changes:** `Destination`, `Category`, `Gallery`, `Offer` models + seed script.
- **API:** `GET /destinations`, `/destinations/popular`, `/destinations/:slug`, `/categories`, `/offers`.
- **Frontend:** `/`, `/about`, `/destinations`, `/destinations/:slug`, `/gallery`, `/offers`, `/contact`, `/faqs`, `/terms`, `/privacy`.
- **Testing:** Catalog pagination/filter API tests, responsive UI & accessibility checks.
- **Completion:** Guests can browse, search, and filter all public pages with real seeded data.

## Phase 3: Authentication & Security
- **Dependencies:** Phase 1.
- **Scope:** Full AuthN/AuthZ, HttpOnly JWT + rotating refresh tokens, CSRF, rate limiting, email verification & password reset.
- **DB Changes:** `User`, `Session`, `AuditLog` models.
- **API:** `/api/v1/auth/*`, `GET/PATCH /users/me`, `/users/me/sessions`.
- **Frontend:** `/login`, `/signup`, `/verify-email`, `/forgot-password`, `/reset-password`, protected route guards.
- **Testing:** Auth flow integration tests, token reuse detection test, CSRF/RBAC `401`/`403` matrix.
- **Completion:** Complete auth lifecycle verified with `HttpOnly` cookies and session revocation.

## Phase 4: User Dashboard
- **Dependencies:** Phase 2, Phase 3.
- **Scope:** Authenticated customer hub.
- **DB Changes:** `Favourite`, `RecentlyViewed` models.
- **API:** `/users/me/favourites/*`, `/users/me/recently-viewed`, `/users/me/change-password`.
- **Frontend:** `/dashboard`, `/dashboard/profile`, `/dashboard/saved`, `/dashboard/security`.
- **Testing:** Ownership/IDOR tests, dashboard navigation & state tests.
- **Completion:** Users manage profile, preferences, saved/recent destinations, and active sessions.

## Phase 5: 10-Step Trip Planner
- **Dependencies:** Phase 2, Phase 3, Phase 4.
- **Scope:** Stateful 10-step wizard with shared Zod validation, guest `localStorage` persistence, and guest-to-user save handoff.
- **DB Changes:** `Trip` model.
- **API:** `POST /planner/validate-step`, `POST /planner/preview`, CRUD `/trips/*`.
- **Frontend:** `/planner` (Steps 1–10), `/dashboard/trips`, `/dashboard/trips/:tripId`.
- **Testing:** Step-by-step Zod validation tests, guest-to-user handoff E2E test.
- **Completion:** Guests can complete all 10 steps and save seamlessly upon login.

## Phase 6: AI Travel Intelligence
- **Dependencies:** Phase 5.
- **Scope:** `IAIProvider` abstraction, `OpenAIProvider`, `RuleBasedAIProvider` fallback, natural-language trip modification, travel assistant chat, multilingual support, strict non-fabrication guardrails.
- **DB Changes:** `TravelConversation` model.
- **API:** `POST /ai/trips/:tripId/generate`, `/ai/trips/:tripId/modify`, `/ai/assistant/chat`, `/ai/recommendations`.
- **Frontend:** AI chat drawer on `/dashboard/trips/:tripId`, AI recommendation widget.
- **Testing:** Mocked OpenAI + fallback activation tests, guardrail prompt tests.
- **Completion:** Itinerary generation & modification work reliably with automatic rule-based fallback.

## Phase 7: Travel Inventory
- **Dependencies:** Phase 2.
- **Scope:** `IInventoryProvider` abstraction for Hotels, Flights, Trains, Buses, Local Transport, Activities; normalized DTOs; TTL caching; timeouts/retries; explicit `isDemoData` badging.
- **DB Changes:** `TravelProvider` model.
- **API:** `GET /inventory/search`, `GET /inventory/:category/:externalId`.
- **Frontend:** `/inventory` search, filters, sorting, side-by-side comparison drawer.
- **Testing:** Provider normalization tests, cache hit/miss tests, timeout fallback tests.
- **Completion:** Users can search, filter, and compare normalized inventory with clear Demo Data badges.

## Phase 8: Booking & Payments
- **Dependencies:** Phase 4, Phase 5, Phase 7.
- **Scope:** Server-side price calculation (integer paise), immutable booking snapshots, coupon validation, Razorpay & Mock payment providers, HMAC verification, idempotent webhooks, invoice generation, cancellations.
- **DB Changes:** `Booking`, `Payment`, `Invoice`, `Coupon` models.
- **API:** `/bookings/*`, `/payments/orders`, `/payments/verify`, `/webhooks/razorpay`, `/invoices/*`, `/coupons/validate`.
- **Frontend:** `/checkout/:bookingId`, `/dashboard/bookings`, `/dashboard/bookings/:bookingId`, `/dashboard/payments`, `/dashboard/invoices`.
- **Testing:** Price calculation unit tests, HMAC signature & webhook idempotency tests, full Mock checkout E2E.
- **Completion:** End-to-end booking, payment, invoice, and cancellation lifecycle verified.

## Phase 9: Admin Dashboard
- **Dependencies:** Phase 2–8.
- **Scope:** Full 15-module admin portal with RBAC and `AuditLog` recording.
- **DB Changes:** Indexes for admin reporting queries.
- **API:** `/api/v1/admin/*`, `/api/v1/analytics/overview`.
- **Frontend:** `/admin/*` (Overview with Recharts, Users, Destinations, Categories, Inventory, Offers, Bookings, Payments, Refunds, Coupons, AI Monitoring, Providers, Analytics, Audit Logs, Settings).
- **Testing:** Admin RBAC (`user` rejected with `403`, `admin` vs `super_admin` boundaries), audit log emission tests.
- **Completion:** All 15 admin modules operational and audit-logged.

## Phase 10: Notifications & Background Jobs
- **Dependencies:** Phase 8, Phase 9.
- **Scope:** `BackgroundJob` worker, `IEmailProvider` (Resend + Console), in-app `Notification` inbox, booking/payment/refund emails, pre-travel reminders.
- **DB Changes:** `Notification`, `BackgroundJob` models.
- **API:** `/notifications/*`.
- **Frontend:** Header notification bell + `/dashboard/notifications`.
- **Testing:** Job retry/dead-letter tests, notification read/unread API tests.
- **Completion:** Async emails and in-app notifications reliably delivered without blocking HTTP requests.

## Phase 11: Reviews & Ratings
- **Dependencies:** Phase 8.
- **Scope:** Verified-booking-only reviews; moderation queue in Admin; Home page testimonials wired to approved verified reviews.
- **DB Changes:** `Review` model.
- **API:** `POST /reviews` (verified booking check), `GET /destinations/:slug/reviews`, Admin moderation endpoints.
- **Frontend:** Review submission on completed bookings, Destination reviews tab, Home testimonials.
- **Testing:** Unverified booking review rejection (`403`/`422`), moderation flow test.
- **Completion:** Only verified booking reviews appear on public pages.

## Phase 12: Advanced Travel Experience *(Future Extensible)*
- **Dependencies:** Phase 5, Phase 10.
- **Scope:** Group trip collaboration, shared read-only/editable itineraries, travel document vault.
- **DB Changes:** `GroupTrip`, `GroupMember` models.
- **API & Frontend:** `/trips/:tripId/share`, `/shared/:shareSlug`, member invite flows.
- **Completion:** Multi-user trip sharing verified with strict access controls.

## Phase 13: Business & Revenue Management *(Future Extensible)*
- **Dependencies:** Phase 8, Phase 9.
- **Scope:** Affiliate links, travel partner commission tracking, promotional campaign analytics, loyalty points foundation.
- **Completion:** Partner attribution and commission reporting accurate in minor units.

## Phase 14: QA & Security Audit
- **Dependencies:** Phase 1–11 (and active Phase 12–13).
- **Scope:** Full E2E Playwright suite, OWASP ZAP baseline scan, dependency audit, k6/Artillery load test against 500+ concurrent user target, WCAG 2.1 AA audit.
- **Completion:** Zero critical/high security findings; load test p95 latency & error rate targets verified.

## Phase 15: Deployment & Launch
- **Dependencies:** Phase 14.
- **Scope:** Production MongoDB Atlas cluster, Razorpay live keys, Resend domain verification, CI/CD release, DNS/TLS, monitoring & alerting activation, smoke tests.
- **Completion:** Production health checks green, synthetic booking smoke test passed, go-live sign-off.
