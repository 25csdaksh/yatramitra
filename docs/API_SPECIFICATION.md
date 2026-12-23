# API Specification — YatraMitra (`/api/v1/`)

**Version:** 1.0 (Phase 0 Blueprint)  
**Base URL:** `/api/v1`  
**Format:** JSON (`application/json`), UTF-8

---

## 1. API Conventions & Standard Envelopes

### 1.1 Success Envelope
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 145,
    "totalPages": 8,
    "requestId": "req_01J..."
  }
}
```

### 1.2 Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable summary",
    "details": [
      { "field": "budget.amountMinor", "message": "Must be a positive integer" }
    ],
    "requestId": "req_01J..."
  }
}
```
Standard HTTP Codes: `200`, `201`, `400` (Validation), `401` (Unauthenticated), `403` (Forbidden/CSRF), `404` (Not Found), `409` (Conflict), `422` (Business Rule), `429` (Rate Limited), `500` (Internal), `503` (Provider Unavailable).

---

## 2. Endpoint Groups

### Group 1: Authentication (`/api/v1/auth`)
| Method | Endpoint | Auth | Request / Notes | Response / Errors |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/signup` | Public | `{ name, email, password }` (Zod strong password) | `201` User DTO + verification email queued; `409` email exists |
| `POST` | `/auth/login` | Public | `{ email, password }` | `200` User DTO + `HttpOnly` access & refresh cookies; `401` invalid |
| `POST` | `/auth/logout` | User+ | Revokes current `Session` & clears cookies | `200` `{ loggedOut: true }` |
| `POST` | `/auth/refresh` | Cookie | Rotates refresh token; detects token reuse & revokes family | `200` rotated cookies; `401` expired/revoked |
| `POST` | `/auth/verify-email` | Public | `{ token }` | `200` `{ verified: true }`; `400` invalid/expired |
| `POST` | `/auth/forgot-password` | Public | `{ email }` | `200` generic success (prevents email enumeration) |
| `POST` | `/auth/reset-password` | Public | `{ token, newPassword }` | `200` password updated & all sessions revoked |
| `GET` | `/auth/csrf-token` | Public | Issues CSRF token cookie + value | `200` `{ csrfToken }` |

### Group 2: Users (`/api/v1/users`)
| Method | Endpoint | Auth | Request / Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/users/me` | User+ | Returns current user profile & preferences |
| `PATCH` | `/users/me` | User+ | Updates `name`, `phone`, `avatarUrl`, `preferences` |
| `POST` | `/users/me/change-password` | User+ | `{ currentPassword, newPassword }` |
| `GET` | `/users/me/sessions` | User+ | Lists active `Session` records (device, IP, createdAt) |
| `DELETE` | `/users/me/sessions/:sessionId` | User+ | Revokes specific session |
| `GET` | `/users/me/favourites` | User+ | Paginated saved destinations |
| `POST` | `/users/me/favourites/:destinationId` | User+ | Adds destination to favourites |
| `DELETE` | `/users/me/favourites/:destinationId` | User+ | Removes destination from favourites |
| `GET` | `/users/me/recently-viewed` | User+ | Last 20 recently viewed destinations |

### Group 3: Destinations (`/api/v1/destinations`)
| Method | Endpoint | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/destinations` | Public | Query: `q`, `travelType`, `category`, `season`, `maxBudgetMinor`, `page`, `limit`, `sort` |
| `GET` | `/destinations/popular` | Public | Top published popular destinations |
| `GET` | `/destinations/:slug` | Public | Full destination details + approved reviews; records `RecentlyViewed` if logged in |
| `GET` | `/destinations/:slug/gallery` | Public | Gallery images for destination |

### Group 4: Categories & Offers (`/api/v1/categories`, `/api/v1/offers`)
| Method | Endpoint | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/categories` | Public | Active categories ordered by `displayOrder` |
| `GET` | `/offers` | Public | Active offers within `[validFrom, validTo]` |
| `GET` | `/offers/:slug` | Public | Single offer details |

### Group 5: Trips (`/api/v1/trips`)
| Method | Endpoint | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/trips` | User+ | Paginated list of user's saved trips (`status` filter) |
| `POST` | `/trips` | User+ | Saves validated 10-step `plannerInput` + optional `itinerary` |
| `GET` | `/trips/:tripId` | User+ (Owner) | Full trip & itinerary; `403` if not owner |
| `PATCH` | `/trips/:tripId` | User+ (Owner) | Updates trip title, inputs, or status |
| `DELETE` | `/trips/:tripId` | User+ (Owner) | Archives or deletes trip |

### Group 6: 10-Step Planner (`/api/v1/planner`)
| Method | Endpoint | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `POST` | `/planner/validate-step` | Public | Validates single step (`step: 1..10`, `payload`) via shared Zod schema |
| `POST` | `/planner/preview` | Public (Rate-limited) | Generates indicative itinerary & budget breakdown without DB persistence (for guests & users) |

### Group 7: AI Intelligence (`/api/v1/ai`)
| Method | Endpoint | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `POST` | `/ai/trips/:tripId/generate` | User+ (Owner) | Generates/regenerates itinerary via `AIService` (OpenAI or rule-based fallback) |
| `POST` | `/ai/trips/:tripId/modify` | User+ (Owner) | Natural-language modification `{ instruction, language }` |
| `POST` | `/ai/assistant/chat` | User+ | Context-aware travel Q&A; persists to `TravelConversation` |
| `POST` | `/ai/recommendations` | Public (Rate-limited) | Destination recommendations from budget, season, interests |

### Group 8: Travel Inventory (`/api/v1/inventory`)
| Method | Endpoint | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/inventory/search` | Public | Query: `category` (`hotel`\|`flight`\|`train`\|`bus`\|`local_transport`\|`activity`), `destination`, `checkIn`, `checkOut`, `guests`, `minPriceMinor`, `maxPriceMinor`, `sort`, `page`, `limit`. Returns normalized DTOs with `sourceProvider` and `isDemoData`. |
| `GET` | `/inventory/:category/:externalId` | Public | Detailed normalized item view |

### Group 9: Bookings (`/api/v1/bookings`)
| Method | Endpoint | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/bookings` | User+ | User's bookings (paginated, filterable by status) |
| `POST` | `/bookings` | User+ | Creates booking with server-calculated `pricingSnapshot` & `itemsSnapshot`; validates optional `couponCode` |
| `GET` | `/bookings/:bookingId` | User+ (Owner) | Full booking detail showing separate `paymentStatus` & `providerReservationStatus` |
| `POST` | `/bookings/:bookingId/cancel` | User+ (Owner) | Requests cancellation `{ reason }`; computes policy refund eligibility |

### Group 10: Payments & Webhooks (`/api/v1/payments`, `/api/v1/webhooks`)
| Method | Endpoint | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `POST` | `/payments/orders` | User+ (Owner) | `{ bookingId }` -> Creates Razorpay/Mock order for `pricingSnapshot.totalAmountMinor` |
| `POST` | `/payments/verify` | User+ (Owner) | `{ bookingId, providerOrderId, providerPaymentId, signature }` -> HMAC-SHA256 verification; marks paid & queues invoice |
| `GET` | `/payments/history` | User+ | User's payment & refund history |
| `POST` | `/webhooks/razorpay` | Signature | Verifies `X-Razorpay-Signature` over raw body; idempotent via `processedWebhookEventIds` |

### Group 11: Invoices (`/api/v1/invoices`)
| Method | Endpoint | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/invoices` | User+ | List user's invoices |
| `GET` | `/invoices/:invoiceId` | User+ (Owner) | Invoice JSON detail |
| `GET` | `/invoices/:invoiceId/download` | User+ (Owner) | Printable HTML / PDF invoice stream |

### Group 12: Coupons (`/api/v1/coupons`)
| Method | Endpoint | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `POST` | `/coupons/validate` | User+ | `{ code, orderAmountMinor }` -> Returns `{ valid, discountMinor, finalAmountMinor }` or `422` reason |

### Group 13: Notifications (`/api/v1/notifications`)
| Method | Endpoint | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/notifications` | User+ | Paginated notifications + `unreadCount` |
| `PATCH` | `/notifications/:id/read` | User+ (Owner) | Marks single notification read |
| `POST` | `/notifications/read-all` | User+ | Marks all user notifications read |

### Group 14: Admin Portal (`/api/v1/admin`)
Requires `role: 'admin' | 'super_admin'` (unless noted `super_admin` only):
- `GET /admin/users`, `PATCH /admin/users/:id/status`, `PATCH /admin/users/:id/role` (`super_admin`)
- `POST/PATCH/DELETE /admin/destinations`, `/admin/categories`, `/admin/offers`, `/admin/coupons`, `/admin/inventory`
- `GET /admin/bookings`, `PATCH /admin/bookings/:id/provider-status`
- `GET /admin/payments`, `GET /admin/refunds`, `POST /admin/refunds/:bookingId/initiate`
- `GET /admin/ai-monitoring`, `GET /admin/providers`, `GET /admin/audit-logs`
- `GET/PATCH /admin/settings` (`super_admin`)

### Group 15: Analytics & Health (`/api/v1/analytics`, `/api/v1/health`)
| Method | Endpoint | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/analytics/overview` | Admin+ | Revenue (minor units), booking counts, conversion funnel, top destinations |
| `GET` | `/health` | Public | Liveness & DB readiness check |
