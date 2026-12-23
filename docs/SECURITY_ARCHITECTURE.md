# Security Architecture — YatraMitra

**Version:** 1.0 (Phase 0 Blueprint)

---

## 1. Authentication & Session Management

- **Password Hashing:** `bcrypt` (cost factor 12) or `argon2id`; passwords require min 8 chars, mixed case, number, and symbol.
- **Token Architecture:**
  - **Access Token (JWT):** Short-lived (`15m`), signed with `JWT_ACCESS_SECRET` (HS256), stored in `HttpOnly; Secure; SameSite=Lax` cookie (`ym_access`).
  - **Refresh Token:** Opaque cryptographically random token (`7d`), stored in `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth` cookie (`ym_refresh`). Only its **SHA-256 hash** is stored in MongoDB `Session`.
- **Refresh Token Rotation & Reuse Detection:** Every `/auth/refresh` call issues a new refresh token in the same `tokenFamilyId` and invalidates the previous one. If a previously used refresh token is replayed, the **entire token family is immediately revoked** (mitigating token theft).
- **Session Revocation:** Users can view active sessions and revoke individual devices or all other sessions; password reset revokes all active sessions.

---

## 2. Authorization, RBAC & Resource Ownership

- **Role Hierarchy:** `guest` < `user` < `admin` < `super_admin`.
- **Middleware Chain:** `authenticate` (verifies JWT) -> `requireRole(['admin', 'super_admin'])` -> `requireOwnership(model)` (checks `resource.userId.equals(req.user.id)`).
- **IDOR Prevention:** Every user-owned resource (`Trip`, `Booking`, `Payment`, `Invoice`, `Notification`, `TravelConversation`) enforces `userId: req.user.id` in the database query itself, never trusting client-supplied `userId` fields.

---

## 3. Web & API Hardening

| Control | Implementation |
| :--- | :--- |
| **CSRF Protection** | Double-submit cookie pattern (`X-CSRF-Token` header validated against signed `ym_csrf` cookie on all state-changing `POST`/`PUT`/`PATCH`/`DELETE` routes, except signature-verified webhooks). |
| **CORS** | Strict allowlist from `CORS_ALLOWED_ORIGINS` env var with `credentials: true`. Wildcard `*` is forbidden. |
| **Rate Limiting** | Tiered limits: Global (`100 req / 15m` per IP), Auth endpoints (`10 req / 15m` per IP+email), AI/Planner preview (`20 req / 15m`), Admin (`200 req / 15m`). Redis-backed in multi-instance prod. |
| **Input Validation** | Every `req.body`, `req.query`, and `req.params` is parsed through strict **Zod** schemas (`.strict()` strips/rejects unknown fields to prevent mass assignment). |
| **NoSQL Injection Prevention** | Zod type enforcement ensures strings cannot be replaced by `$gt`/`$ne` objects, plus `express-mongo-sanitize` strips `$` and `.` keys from inputs. |
| **XSS Protection** | React's default JSX escaping, `helmet` security headers (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`), and `HttpOnly` cookies (JS cannot read JWTs). |
| **Secure File Uploads** | Magic-byte MIME verification (not just extension), 5 MB size cap, randomized UUID filenames, stored outside executable webroot / on Cloudinary/S3. |
| **Secrets Management** | Zero secrets in repo; validated at startup via Zod env schema; Pino logger redacts `password`, `authorization`, `cookie`, `razorpay_signature`, and API keys. |

---

## 4. Payment & Webhook Security

1. **Server-Side Price Authority:** Checkout amounts are NEVER accepted from the client. `Booking` computes `pricingSnapshot.totalAmountMinor` exclusively on the server from verified catalog/inventory prices and validated coupons.
2. **Signature Verification:** `/payments/verify` computes `HMAC-SHA256(orderId + "|" + paymentId, RAZORPAY_KEY_SECRET)` using `crypto.timingSafeEqual`.
3. **Webhook Idempotency:** `/webhooks/razorpay` verifies `X-Razorpay-Signature` against the **raw unparsed request body** (`express.raw()`). Before applying state transitions, it atomically checks and appends `eventId` to `Payment.processedWebhookEventIds` so duplicate webhook deliveries are safe no-ops.

---

## 5. Audit Logging

All sensitive actions (login failures, role changes, suspension, refund initiation, booking provider overrides, platform setting edits) write an immutable `AuditLog` document with `actorId`, `actorRole`, `action`, `targetResource`, `targetId`, `ipAddress`, `requestId`, and `changes`.

---

## 6. Threat Model (STRIDE Summary)

| Threat | Target | Mitigation |
| :--- | :--- | :--- |
| **Spoofing** | Stolen JWT / Session | `HttpOnly` cookies, short 15m access TTL, refresh token rotation + reuse detection |
| **Tampering** | Price/Coupon manipulation at checkout | Server-side `pricingSnapshot` calculation, integer paise, HMAC signature check |
| **Repudiation** | Disputed admin refunds / deletions | Immutable `AuditLog` with requestId, actor, IP, and before/after diff |
| **Information Disclosure** | IDOR on Bookings/Invoices | Strict `userId` ownership scoping in all DB queries; PII redaction in logs |
| **Denial of Service** | AI / Inventory endpoint flooding | Tiered rate limits, request timeouts, circuit breakers, rule-based AI fallback |
| **Elevation of Privilege** | User calling `/admin/*` | `requireRole` middleware + `super_admin` gate for role/settings changes |

---

## 7. Security Testing Strategy

- Automated unit/integration tests for RBAC (`401`/`403` matrices), IDOR attempts, CSRF rejection, and invalid Razorpay/webhook signatures.
- `npm audit --audit-level=high` in CI pipeline.
- Pre-launch OWASP ZAP baseline scan and manual penetration checklist in Phase 14.
