# Security Controls & Checklist

## Implemented Controls

- **Password Security**: `bcryptjs` hashing (cost factor 12 outside test mode); strict Zod strength policy (min 8 chars, upper, lower, digit, symbol).
- **Session & Token Security**: Short-lived JWT access tokens (`15m`) + rotating refresh tokens (`7d`) stored as SHA-256 hashes in MongoDB. Presenting a previously rotated refresh token revokes the entire session (token reuse detection).
- **Cookie Protection**: HttpOnly, configurable `SameSite` and `Secure` flags on auth cookies.
- **CSRF Protection**: Signed double-submit `ym_csrf` cookie matched against `X-CSRF-Token` header for cookie-authenticated mutations.
- **Authoritative Server Pricing**: Client-submitted prices, discounts, or payment statuses are completely ignored. Totals, taxes, coupons, and payment order amounts are recomputed strictly on the backend from database records.
- **Payment Verification**: Timing-safe HMAC-SHA256 verification on both checkout confirmation and Razorpay webhook payloads, plus idempotency protection.
- **Input & NoSQL Injection Protection**: Strict Zod validation across routes, recursive stripping of `$`-prefixed and prototype-pollution keys, escaped regex queries, and formula-injection-safe CSV exports (`csvCell`).
- **Headers & Abuse Protection**: `helmet`, strict production CORS allowlist, request body size cap (`1mb`), Pino secret redaction, general and auth-specific rate limiting, and 5-attempt login account lockout.
- **Authorization & Ownership**: Every booking, invoice PDF, trip, itinerary PDF, notification, favorite, and support ticket checks ownership (`userId === req.auth.userId`). Admin routes enforce `authorize('admin', 'super_admin')` and write immutable `AuditLog` entries.
- **Production Startup Guard**: API refuses to boot in `NODE_ENV=production` if default dev secrets or missing `MONGODB_URI` are detected.

## Pre-Production Operator Checklist

- [ ] Generate cryptographically random 48+ byte strings for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `CSRF_SECRET`.
- [ ] Replace seeded admin/demo passwords immediately.
- [ ] Set `USE_MEMORY_DB=false` and configure MongoDB Atlas IP access list & least-privilege database user.
- [ ] Set `COOKIE_SECURE=true` and strict `CLIENT_ORIGIN` HTTPS domain.
- [ ] Enable `RAZORPAY_WEBHOOK_SECRET` and complete Razorpay merchant KYC before switching from test/demo mode.
