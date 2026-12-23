# Risk Register — YatraMitra

**Version:** 1.0 (Phase 0 Blueprint)

| ID | Category | Risk Description | Likelihood | Impact | Mitigation Strategy |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **R-01** | **Technical / AI** | OpenAI API outage, high latency, or quota exhaustion breaks itinerary generation | Medium | High | `AIService` enforces strict timeout (`15s`) and automatically falls back to `RuleBasedAIProvider`. |
| **R-02** | **Product / Trust** | AI hallucinates live hotel/flight prices or fake booking confirmations | High (if unguarded) | Critical | System prompts forbid live price/availability claims; all AI outputs carry `isIndicativeEstimate: true` and UI disclaimer. |
| **R-03** | **Financial / Security** | Payment captured at Razorpay, but client closes browser before `/payments/verify` | Medium | High | Authoritative Razorpay webhook (`/webhooks/razorpay`) reconciles payment & triggers invoice asynchronously with idempotency. |
| **R-04** | **Financial / Ops** | Payment succeeds (`paid`) while external travel provider fails (`failed`) | Medium | High | Decoupled `paymentStatus` and `providerReservationStatus` on `Booking`; admin escalation queue + automated/manual refund workflow. |
| **R-05** | **Legal / Trust** | Users mistake demo inventory for live bookable inventory | Medium | High | `isDemoData: true` enforced in DTOs and rendered with prominent `Demo Data` badge; live booking disabled or clearly marked simulated. |
| **R-06** | **Security** | Refresh token theft or CSRF attack on authenticated endpoints | Low–Med | Critical | `HttpOnly; Secure; SameSite=Lax` cookies, refresh token rotation with family reuse detection, and double-submit CSRF tokens. |
| **R-07** | **Financial / Bugs** | Floating-point rounding errors in INR GST & coupon calculations | Medium | High | Strict integer minor units (paise) across DB, backend, shared schemas, and frontend display formatters. |
| **R-08** | **Performance** | Slow inventory search or DB queries under 500+ concurrent users | Medium | Medium | Compound MongoDB indexes, TTL inventory caching, route code-splitting, pagination, and Phase 14 k6 load testing. |
| **R-09** | **Compliance** | PII exposure in logs or non-compliance with India DPDP Act | Low | High | Pino log redaction, encrypted Atlas storage, clear Privacy Policy, and user account deletion/export path. |
| **R-10** | **Scope Creep** | Overbuilding Phase 12–13 future modules delays core MVP launch | High | Medium | Strict Phase 0–11 core boundary; future models (`GroupTrip`, `Review`) designed cleanly now but implemented in dedicated later phases. |
