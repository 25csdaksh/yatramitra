# UI/UX Design System & Frontend Route Map — YatraMitra

**Version:** 1.0 (Phase 0 Blueprint)

---

## 1. Brand Identity & Design Philosophy

YatraMitra blends **editorial warmth** with **modern travel utility** — evoking trust, calm planning, and aspirational Indian & global hospitality.

### 1.1 Color Palette & 60/30/10 Ratio

| Role | Name | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **60% Light Surfaces** | Background Cream | `#F8F2E8` | Page canvas, subtle section backgrounds |
| **60% Light Surfaces** | Pure White | `#FFFFFF` | Cards, modals, inputs, elevated surfaces |
| **30% Primary / Dark** | Primary Forest Green | `#123B2A` | Header/footer accents, primary buttons, dark feature bands, active nav |
| **30% Primary / Dark** | Text Ink | `#20251F` | Primary body copy, headings on light surfaces |
| **10% Accent** | Accent Gold | `#D99B39` | Highlights, badges, star ratings, key CTAs, active step indicators |

**Semantic Support Colors:**
- Success: `#1B6B46` (Forest-harmonized green)
- Warning: `#B7791F` (Deep amber)
- Error / Danger: `#B83232` (Muted crimson)
- Info: `#2B6CB0`
- Muted Text: `#5A6358`
- Border Subtle: `#E5DDD0` (Warm stone border)

### 1.2 Typography
- **Headings:** `Outfit` (Weights: 500, 600, 700) — Geometric, modern, approachable.
- **Body & UI:** `Plus Jakarta Sans` (Weights: 400, 500, 600, 700) — High legibility at small sizes and tabular numbers (`tabular-nums`) for prices.

| Token | Size (Desktop / Mobile) | Line Height | Weight | Font |
| :--- | :--- | :--- | :--- | :--- |
| `display-xl` | `3.5rem` / `2.25rem` | `1.1` | 700 | Outfit |
| `h1` | `2.5rem` / `1.875rem` | `1.15` | 700 | Outfit |
| `h2` | `2rem` / `1.5rem` | `1.2` | 600 | Outfit |
| `h3` | `1.5rem` / `1.25rem` | `1.3` | 600 | Outfit |
| `h4` | `1.125rem` | `1.4` | 600 | Outfit |
| `body-lg` | `1.125rem` | `1.6` | 400 | Plus Jakarta Sans |
| `body` | `1rem` | `1.6` | 400 | Plus Jakarta Sans |
| `body-sm` | `0.875rem` | `1.5` | 400 | Plus Jakarta Sans |
| `caption` | `0.75rem` | `1.4` | 500 | Plus Jakarta Sans |

---

## 2. Design Tokens

- **Spacing Scale (4px base):** `4px (1)`, `8px (2)`, `12px (3)`, `16px (4)`, `24px (6)`, `32px (8)`, `48px (12)`, `64px (16)`, `96px (24)`.
- **Border Radius:**
  - `radius-sm`: `6px` (badges, tags)
  - `radius-md`: `10px` (inputs, buttons)
  - `radius-lg`: `16px` (cards, panels)
  - `radius-xl`: `24px` (hero containers, modals)
  - `radius-full`: `9999px` (pills, avatars)
- **Shadows (Warm-tinted):**
  - `shadow-sm`: `0 1px 3px rgba(32, 37, 31, 0.06)`
  - `shadow-md`: `0 6px 20px rgba(18, 59, 42, 0.08)`
  - `shadow-lg`: `0 16px 40px rgba(18, 59, 42, 0.12)`
- **Responsive Breakpoints:**
  - `sm`: `640px` (Large mobile)
  - `md`: `768px` (Tablet)
  - `lg`: `1024px` (Small desktop)
  - `xl`: `1280px` (Standard desktop, max container `1280px`)
  - `2xl`: `1536px`

---

## 3. Core Component Patterns

- **Buttons:**
  - `Primary`: `#123B2A` bg, `#FFFFFF` text, hover `#0D2C1F`.
  - `Accent`: `#D99B39` bg, `#20251F` text (high contrast), hover `#C4882B`.
  - `Secondary / Outline`: Transparent bg, `1px solid #123B2A`, `#123B2A` text.
  - `Ghost`: Transparent bg, `#20251F` text, subtle `#F8F2E8` hover.
  - `Danger`: `#B83232` bg, `#FFFFFF` text.
- **Inputs:** `#FFFFFF` bg, `1px solid #E5DDD0`, `10px` radius, `2px solid #123B2A` focus ring, clear inline error text below.
- **Cards:** `#FFFFFF` bg, `16px` radius, `shadow-sm`, `1px solid #E5DDD0`, `16:10` image aspect ratio for destination cards, subtle `translateY(-2px)` transition on hover.
- **Modals:** Centered overlay (`max-w-lg` / `max-w-2xl`), `#FFFFFF` surface, `24px` radius, focus-trapped, ESC-closable, backdrop `rgba(18, 59, 42, 0.45)`.
- **Loading & Error States:** Skeleton loaders matching card/table geometry; friendly empty states with primary recovery CTA; inline error banners with retry button.
- **Demo Data Badge:** Any demo inventory item displays a clear `#D99B39` / `#F8F2E8` pill: `Demo Data — Indicative Only`.

---

## 4. Complete Frontend Route Map

### 4.1 Public Routes (`PublicLayout`)
| Path | Page | Auth |
| :--- | :--- | :--- |
| `/` | Home (Hero, Search, AI intro, Popular, Categories, Offers, How it works, Verified Testimonials, CTA) | Public |
| `/about` | About Us | Public |
| `/destinations` | Destinations Directory | Public |
| `/destinations/:slug` | Destination Details | Public |
| `/gallery` | Photo Gallery | Public |
| `/offers` | Offers & Deals | Public |
| `/contact` | Contact Us | Public |
| `/faqs` | FAQs | Public |
| `/terms` | Terms & Conditions | Public |
| `/privacy` | Privacy Policy | Public |
| `/planner` | 10-Step AI Trip Planner Wizard | Public (Guest allowed; login to save) |
| `/inventory` | Travel Inventory Search & Comparison | Public |

### 4.2 Auth Routes (`AuthLayout`)
| Path | Page |
| :--- | :--- |
| `/login` | Login |
| `/signup` | Signup |
| `/verify-email` | Email Verification Handler |
| `/forgot-password` | Forgot Password |
| `/reset-password` | Reset Password |

### 4.3 User Dashboard Routes (`DashboardLayout` — Role: `user`+)
| Path | Page |
| :--- | :--- |
| `/dashboard` | User Overview |
| `/dashboard/profile` | Profile & Travel Preferences |
| `/dashboard/saved` | Saved & Recently Viewed Destinations |
| `/dashboard/trips` | My Trips List |
| `/dashboard/trips/:tripId` | Trip Detail & AI Chat Modifier |
| `/dashboard/bookings` | My Bookings |
| `/dashboard/bookings/:bookingId` | Booking Detail, Payment & Provider Status |
| `/dashboard/payments` | Payment History |
| `/dashboard/invoices` | Invoices List & Download |
| `/dashboard/notifications` | Notifications Center |
| `/dashboard/security` | Account Security & Active Sessions |
| `/checkout/:bookingId` | Razorpay Checkout & Summary |

### 4.4 Admin Routes (`AdminLayout` — Role: `admin` | `super_admin`)
| Path | Page |
| :--- | :--- |
| `/admin` | Admin Overview & KPIs |
| `/admin/users` | User Management |
| `/admin/destinations` | Destination Management |
| `/admin/categories` | Category Management |
| `/admin/inventory` | Hotel & Inventory Management |
| `/admin/offers` | Offers Management |
| `/admin/bookings` | Bookings Management |
| `/admin/payments` | Payments Management |
| `/admin/refunds` | Refunds Management |
| `/admin/coupons` | Coupons Management |
| `/admin/ai-monitoring` | AI Usage & Fallback Monitoring |
| `/admin/providers` | Provider Health & Cache Monitoring |
| `/admin/analytics` | Funnel & Revenue Analytics |
| `/admin/audit-logs` | Immutable Audit Logs |
| `/admin/settings` | Platform Settings (`super_admin`) |
