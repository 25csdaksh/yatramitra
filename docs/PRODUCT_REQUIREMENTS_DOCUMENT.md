# Product Requirements Document (PRD) — YatraMitra

**Version:** 1.0 (Phase 0 Blueprint)  
**Product Name:** YatraMitra  
**Product Type:** AI-Powered Travel Planning & Booking Platform  
**Primary Market:** India (INR)  
**Future Market:** International Travellers (Multi-currency)

---

## 1. Executive Summary & Product Vision

### 1.1 Primary Goal
Build a commercially scalable, real-world travel planning and booking platform where users can discover destinations, plan trips aligned with their budgets, receive AI-powered personalized travel recommendations, compare normalized travel options, find accommodation, book travel services, and manage their entire travel lifecycle from a single unified platform.

### 1.2 Core Problems Solved
1. **Budget Uncertainty:** Travellers do not know how to plan realistic trips within a fixed budget.
2. **Fragmented Comparison:** Travellers struggle to compare hotels and transportation across disconnected platforms.
3. **Generic Itineraries:** Travellers need personalized day-by-day itineraries tailored to their preferences, group composition, and dietary needs.
4. **Research Overhead:** Travellers waste hours researching destinations, seasons, and logistics.
5. **Scattered Management:** Travellers need one central workspace to manage saved trips, bookings, payments, and invoices.
6. **Opaque Pricing:** Travellers need clear, itemized cost breakdowns (base fare, taxes, fees, discounts) before checkout.
7. **Trust Deficit:** Travellers need transparent, trustworthy booking statuses, verified reviews, and clearly labelled inventory sources.

---

## 2. Target Users & Personas

| Persona | Key Needs | Primary Features Used |
| :--- | :--- | :--- |
| **Individual / Solo Traveller** | Safety, budget control, hostels/homestays, flexible itineraries | 10-step planner, AI assistant, hostel inventory |
| **Couples** | Curated experiences, resorts/boutique stays, romantic destinations | Destination discovery, curated offers, itinerary customization |
| **Families** | Multi-traveller pricing (adults/children/infants), reliable transport, veg/Jain food | Family-friendly filters, food preference matching, invoice management |
| **Groups of Friends** | Shared planning, split/group budget awareness, nightlife/adventure | Group trip collaboration (future), multi-traveller cost breakdown |
| **Students** | Strict budget caps, trains/buses, hostels, student-friendly offers | Budget category filters, coupon codes, affordable transport |
| **Budget Travellers** | Maximum value per rupee, transparent cost breakdowns | Per-person budget optimizer, rule-based/AI budget suggestions |
| **Premium Travellers** | Luxury resorts, flights, private transfers, concierge-like AI | Premium tier filters, direct flight/resort comparison |
| **International Tourists** | India-specific guidance, multilingual AI support, clear currency display | Multilingual AI, currency formatting, cultural/seasonal insights |

---

## 3. Functional Requirements

### Module A: Public Website
All public pages must be accessible to **Guest** users without login, optimized for SEO, mobile-first, and fast initial load.

- **Pages:**
  1. **Home (`/`)**: Hero section with primary CTA, destination search bar, AI trip planner introduction, popular destinations grid, travel categories, featured offers carousel/grid, "How It Works" 3–4 step visual, verified-review-only testimonials, conversion CTA sections, and footer.
  2. **About Us (`/about`)**: Mission, India-first story, trust & transparency commitments.
  3. **Destinations (`/destinations`)**: Searchable, filterable, paginated destination directory (state/country, category, budget tier, best season).
  4. **Destination Details (`/destinations/:slug`)**: Hero gallery, overview, best time to visit, average budget range, top attractions, curated stays/transport links, verified reviews, "Plan a Trip Here" CTA.
  5. **Gallery (`/gallery`)**: Filterable high-resolution destination photography showcase.
  6. **Offers (`/offers`)**: Active promotional offers, coupon codes, validity dates, applicability rules.
  7. **Contact Us (`/contact`)**: Support inquiry form, office/support channels, SLA expectations.
  8. **FAQs (`/faqs`)**: Categorized accordion FAQs (planning, AI, bookings, payments, cancellations, refunds).
  9. **Terms & Conditions (`/terms`)**: Legal terms of service, booking & cancellation policies.
  10. **Privacy Policy (`/privacy`)**: Data protection, cookie usage, DPDP Act (India) alignment.

> **Constraint:** Home page testimonials MUST be sourced strictly from verified reviews (`Review.isVerifiedBooking === true` and `status === 'approved'`).

---

### Module B: Authentication & Role-Based Access Control (RBAC)
- **Capabilities:** Signup, Login, Logout, Email verification, Forgot password, Reset password, Refresh token rotation, Active session management (view & revoke), Profile management, Role-based authorization.
- **Roles:**
  - `guest`: Unauthenticated visitor. Can browse public pages, search destinations/inventory, use the 10-step Trip Planner, and interact with limited AI preview. Cannot save trips permanently to DB or complete bookings.
  - `user`: Authenticated registered customer. Full access to User Dashboard, saving/managing trips, AI conversations, bookings, payments, invoices, and notifications.
  - `admin`: Platform operator. Access to Admin Dashboard modules scoped by granular permissions.
  - `super_admin`: Full platform control including admin role assignment, platform settings, and audit log oversight.
- **Guest-to-User Handoff:** Guest planner state is persisted locally (`localStorage` + optional anonymous draft token). When a guest clicks "Save Trip" or "Proceed to Book", they are prompted to sign up or log in, and their draft trip is seamlessly attached to their newly authenticated account.

---

### Module C: User Dashboard (`/dashboard/*`)
Authenticated workspace for registered users:
1. **Profile Management:** Name, phone, avatar, nationality, default currency, emergency contact.
2. **Saved Destinations:** Favourites list with quick-remove and "Plan Trip" actions.
3. **Recently Viewed Destinations:** Chronological list of recently visited destinations.
4. **My Trips:** Saved 10-step planner trips (draft, generated, booked, archived) with edit/duplicate/delete.
5. **My Bookings:** Upcoming, completed, and cancelled bookings with separate payment & provider reservation statuses.
6. **Payment History:** Chronological ledger of all payment attempts, successes, and refunds.
7. **Invoices:** View and download itemized GST-ready PDF/HTML invoices for confirmed bookings.
8. **Notifications:** In-app notification center with read/unread state and mark-all-read.
9. **Travel Preferences:** Default dietary, accommodation, transport, and interest preferences for faster planning.
10. **Account Security & Active Sessions:** Password change, active device/session list, and one-click session revocation ("Log out other devices").

---

### Module D: Advanced 10-Step Trip Planner (`/planner`)
A stateful, validated multi-step wizard with step-by-step Zod validation, progress indicator, and auto-saved draft persistence.

| Step | Name | Fields & Options | Validation & Persistence Rules |
| :--- | :--- | :--- | :--- |
| **1** | **Travel Type** | `india` \| `international` | Required enum. Determines default currency/destination scope. |
| **2** | **Destination** | Country, state, city, or destination ID; explore destination categories | At least one destination or category selected. |
| **3** | **Travel Dates** | `startDate`, `endDate`, `isFlexibleDates` (boolean), optional `flexibleDays` | `startDate >= today`; `endDate >= startDate` (max 30 days initial cap). |
| **4** | **Travellers** | `adults` (min 1), `children` (0+), `infants` (0+, where applicable) | `adults >= 1`; total travellers `<= 20` per standard plan. |
| **5** | **Budget** | `budgetMode` (`total` \| `per_person`), `amountMinor` (integer minor units), `budgetCategory` (`budget` \| `mid_range` \| `premium` \| `luxury`), `currency` (`INR` default) | Positive integer minor units; auto-computes total vs per-person equivalent. |
| **6** | **Transportation** | Multi-select: `flight`, `train`, `bus`, `car`, `bike`, `self_driving` | At least 1 mode selected. |
| **7** | **Accommodation** | Multi-select or primary: `hotel`, `resort`, `hostel`, `homestay`, `guesthouse`, `none` | If `none` selected, other options are cleared. |
| **8** | **Food Preferences** | `pure_veg`, `vegetarian`, `jain`, `vegan`, `non_veg`, `no_preference` | Required single-select (or dietary tags). |
| **9** | **Travel Interests** | Multi-select: `beaches`, `mountains`, `historical`, `adventure`, `wildlife`, `religious`, `shopping`, `nature`, `relaxation`, `nightlife` | Minimum 1 interest, maximum 6 recommended. |
| **10** | **Review & Generate** | Full summary, estimated budget breakdown (Stay, Transport, Food, Activities, Buffer), "Generate Itinerary" (AI or rule-based), "Save Trip" | Guests can review & generate preview; saving/booking prompts login/signup without losing state. |

---

### Module E: AI Travel Intelligence
- **Capabilities:**
  1. **Personalized Itinerary Generation:** Day-by-day schedule aligned with dates, travellers, budget, food, and interests.
  2. **Natural-Language Trip Modification:** Conversational edits (e.g., *"Make Day 3 more relaxed and swap the museum for a beach sunset"*).
  3. **Destination Recommendations:** Suggest destinations matching season, budget, and interests.
  4. **Budget Optimization:** Rebalance stay/transport/activity allocations to fit target budget.
  5. **Travel Assistant:** Context-aware Q&A (packing lists, local etiquette, weather, transit tips).
  6. **Seasonal Recommendations:** Monsoon, winter, summer suitability for Indian and international regions.
  7. **Group Travel Suggestions:** Tailored pacing for families with kids/seniors vs friend groups.
  8. **Multilingual Responses:** English, Hindi, and extensible regional/international language support.
- **Strict Guardrails:**
  - **No Fabrication:** AI MUST NEVER fabricate live prices, real-time seat/room availability, PNR numbers, or booking confirmations. All AI cost figures are explicitly labelled as **indicative estimates**.
  - **Rule-Based Fallback:** If OpenAI is unconfigured, times out, or hits rate/quota limits, `RuleBasedAIProvider` generates a structured, deterministic itinerary from curated destination & category templates so the user never hits a dead end.

---

### Module F: Travel Inventory
- **Categories:** Hotels, Flights, Trains, Buses, Local Transport, Activities & Attractions.
- **Provider Abstraction:** Unified `IInventoryProvider` interface returning a normalized DTO regardless of upstream source.
- **Required Features:**
  - Search filters (price range, rating, category, departure/arrival window, amenities).
  - Sorting (price asc/desc, rating, duration, relevance).
  - Side-by-side comparison (up to 3–4 items).
  - Explicit availability status (`available`, `limited`, `unavailable`, `on_request`).
  - Itemized pricing in integer minor units + currency.
  - Explicit `sourceProvider` identifier (e.g., `demo_inventory`, `amadeus`, `irctc_partner`).
  - `isDemoData: boolean` flag — **Demo inventory MUST be clearly badged in the UI as "Demo Data"**.
  - Cache strategy (TTL-based), configurable timeouts, and bounded retries with circuit-breaker awareness.
  - **Never show fabricated live availability.**

---

### Module G: Booking & Payment
- **Lifecycle:**
  1. Booking creation from a Trip or Inventory selection (captures **immutable price & item snapshots**).
  2. Traveller details capture (names, ages, ID/contact details as required).
  3. Server-side price calculation (base amount + taxes/GST + convenience fee - coupon discount = `totalAmountMinor`).
  4. Coupon validation (active window, usage limits, min order amount, category eligibility).
  5. Checkout & Payment Order creation via `IPaymentProvider` (Razorpay in India; `MockPaymentProvider` in dev/test).
  6. Payment verification (HMAC-SHA256 signature verification on callback).
  7. Webhook verification (idempotent processing of Razorpay webhook events using `eventId` / `paymentId`).
  8. Booking confirmation & automated Invoice generation (`INV-YYYYMM-XXXXXX`).
  9. Cancellation & Refund management (policy-based refund calculation, Razorpay refund initiation, status tracking).
- **Critical Architectural Rules:**
  - **Integer Minor Units:** All INR amounts stored and computed as integer **paise** (e.g., `₹1,500.00` = `150000`).
  - **Decoupled Statuses:** `paymentStatus` (`pending`, `authorized`, `captured`, `failed`, `refunded`, `partially_refunded`) and `providerReservationStatus` (`not_initiated`, `pending_confirmation`, `confirmed`, `failed`, `cancelled`) MUST be stored and displayed separately.

---

### Module H: Admin Dashboard (`/admin/*`)
Role-protected portal (`admin`, `super_admin`) with granular permission checks:
1. **Overview:** KPI cards (GMV, bookings, active users, AI usage), Recharts revenue & booking trends.
2. **User Management:** Search, filter, view profiles, suspend/activate accounts, role management (`super_admin` only for role elevation).
3. **Destination Management:** CRUD destinations, seasons, budgets, coordinates, publish/unpublish.
4. **Category Management:** CRUD travel categories, icons, display order.
5. **Hotel & Inventory Management:** Manage curated/demo inventory items, provider configs, sync status.
6. **Offers Management:** Create/schedule promotional banners and featured offers.
7. **Bookings Management:** Inspect bookings, manually update/reconcile `providerReservationStatus`, handle escalations.
8. **Payments Management:** View payment orders, gateway references, signature verification logs.
9. **Refunds Management:** Review cancellation requests, approve/initiate refunds, track gateway refund IDs.
10. **Coupons Management:** CRUD coupons, percentage/flat discounts, caps, usage analytics.
11. **AI Monitoring:** Token usage, latency, fallback rate, error rate, prompt/safety flags.
12. **Provider Monitoring:** Health checks, latency, cache hit rate, circuit-breaker state per travel provider.
13. **Analytics:** Conversion funnel (Planner -> Save -> Checkout -> Paid), popular destinations, revenue by category.
14. **Audit Logs:** Immutable log of all admin & sensitive user actions (who, what, when, IP, before/after diff).
15. **Platform Settings:** Feature flags, maintenance mode, commission rates, default tax rates, AI fallback toggles.

---

### Module I: Notifications
- **Channels:** Email (`IEmailProvider` — Resend / Console) and In-App (`Notification` collection).
- **Triggers:** Account verification/password reset, Booking created/confirmed, Payment succeeded/failed, Cancellation & Refund updates, Pre-travel reminders (scheduled background job).
- **Preferences:** Users can toggle email/in-app preferences per category (transactional security emails remain mandatory).

---

### Module J: Future Business Modules (Extensible, Not Overbuilt in Initial Phases)
- Verified reviews & ratings (Phase 11).
- Group trip collaboration & shared itineraries (Phase 12).
- Travel document storage (Phase 12).
- Affiliate integrations & travel partner commissions (Phase 13).
- Promotional campaigns & loyalty/reward programs (Phase 13).

---

## 4. Non-Functional Requirements

- **Performance:** Initial target of **500+ concurrent users** with horizontal scaling path; API p95 < 300ms for cached reads; code-split SPA.
- **Security:** OWASP Top 10 mitigations, HttpOnly cookie JWTs, CSRF protection, strict Zod validation, NoSQL injection prevention, HMAC webhook verification, immutable audit logs.
- **Reliability:** Graceful degradation (AI rule-based fallback, inventory demo/cached fallback), idempotent payment webhooks, background job retries.
- **Accessibility:** WCAG 2.1 AA contrast compliance across `#123B2A`, `#F8F2E8`, `#D99B39`, and `#20251F`.
