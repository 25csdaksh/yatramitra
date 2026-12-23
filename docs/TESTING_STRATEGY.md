# Testing Strategy — YatraMitra

**Version:** 1.0 (Phase 0 Blueprint)

---

## 1. Testing Pyramid & Tooling

| Layer | Tooling | Scope & Ownership |
| :--- | :--- | :--- |
| **Unit Tests** | **Vitest** (Frontend & Shared), **`node:test`** (Backend) | Pure functions: INR minor-unit math, coupon discount rules, 10-step Zod schemas, `RuleBasedAIProvider`, inventory normalizers. |
| **Component Tests** | **Vitest + React Testing Library** | UI primitives, 10-step planner wizard navigation/validation, Demo Data badges, checkout summary. |
| **API / Integration Tests** | **`node:test` + Supertest + MongoDB Memory Server (or dedicated test DB)** | Full Express middleware chain: Auth, RBAC, IDOR, CSRF, rate limiting, Razorpay signature & webhook idempotency. |
| **End-to-End (E2E)** | **Playwright** | Critical user journeys in real Chromium: Guest 10-step plan -> Signup handoff -> AI modify -> Inventory compare -> Mock Razorpay checkout -> Invoice download -> Admin refund. |
| **Load & Performance** | **k6** (Phase 14) | Simulates 500+ concurrent users browsing destinations, searching cached inventory, and submitting planner previews. |

---

## 2. Critical Test Suites

1. **Financial & Minor-Unit Accuracy:** Zero floating-point drift on GST, percentage coupons with caps, and partial refunds.
2. **Payment & Webhook Integrity:**
   - Reject tampered `razorpay_signature`.
   - Duplicate webhook delivery (`eventId` already in `processedWebhookEventIds`) returns `200` without double-crediting or duplicate emails.
3. **Auth & RBAC Matrix:**
   - Unauthenticated -> `401` on `/dashboard/*` and `/api/v1/trips`.
   - `user` -> `403` on `/api/v1/admin/*` and other users' `/trips/:id` or `/bookings/:id`.
   - `admin` -> `403` on `super_admin` settings/role endpoints.
4. **AI Resilience:** Simulated OpenAI 500/timeout seamlessly triggers `RuleBasedAIProvider` and marks `generatedBy: 'rule_based'`.

---

## 3. CI Quality Gates (Every PR)
- `tsc --noEmit` across `shared`, `backend`, `frontend`.
- Linter & formatter checks.
- Unit + Integration test suites passing with >= 80% coverage on `services/`, `validators/`, and `shared/`.
- `npm audit --audit-level=high`.
