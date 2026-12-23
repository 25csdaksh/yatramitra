# YatraMitra

**AI-Powered Travel Planning & Booking Platform** — Built for India and designed to scale globally.

> **Current Status:** Phase 0 — Complete Project Planning, Requirements Engineering & System Architecture.  
> No application source code has been generated yet. All architectural blueprints reside in [`docs/`](./docs/).

---

## Overview

YatraMitra enables travellers to discover destinations, plan multi-day trips through a 10-step wizard, receive AI-assisted personalized itineraries (with deterministic rule-based fallback), compare normalized travel inventory across providers, and book trips with Razorpay (using integer minor units in INR paise) — all from one unified platform.

### Key Architectural Pillars

- **Monorepo (npm workspaces):** `frontend/`, `backend/`, and `shared/` written in **TypeScript** end-to-end.
- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, React Router, TanStack Query, Recharts.
- **Backend:** Node.js, Express, TypeScript, Mongoose (MongoDB Atlas), Zod validation, Pino structured logging.
- **Auth & Security:** JWT access + rotating refresh tokens in `HttpOnly` cookies, RBAC (`guest`, `user`, `admin`, `super_admin`), CSRF protection, rate limiting, audit logging.
- **Provider-Independent Abstractions:**
  - **AI:** `IAIProvider` (OpenAI optional + deterministic rule-based fallback; never fabricates live prices or availability).
  - **Inventory:** `IInventoryProvider` (Hotels, Flights, Trains, Buses, Local Transport, Activities; demo data explicitly flagged).
  - **Payments:** `IPaymentProvider` (Razorpay + Mock provider for dev/test; separate `paymentStatus` and `providerReservationStatus`).
  - **Email:** `IEmailProvider` (Resend + console/dev logger).

---

## Planned Monorepo Structure

```text
yatramitra/
├── frontend/                 # React 19 + Vite + Tailwind CSS v4 SPA
├── backend/                  # Node.js + Express + Mongoose REST API (/api/v1)
├── shared/                   # Shared Zod schemas, TypeScript types, constants, utils
├── docs/                     # Phase 0 Architecture & Planning Blueprints
├── scripts/                  # Seed, migration, and verification scripts (Phase 1+)
├── .env.example              # Environment variable template
├── .gitignore                # Git ignore rules
├── package.json              # Root workspace configuration (Phase 1)
└── README.md                 # Project overview
```

---

## Phase 0 Documentation Index

| Document | Description |
| :--- | :--- |
| [Product Requirements Document](./docs/PRODUCT_REQUIREMENTS_DOCUMENT.md) | Vision, personas, functional requirements, 10-step planner, AI, inventory, booking, admin, and future modules |
| [System Architecture](./docs/SYSTEM_ARCHITECTURE.md) | Tech stack justification, monorepo design, provider abstractions, caching, scalability, and data flows |
| [Database Design](./docs/DATABASE_DESIGN.md) | Complete MongoDB/Mongoose schema for all 22 entities, indexes, ownership rules, and immutable snapshots |
| [API Specification](./docs/API_SPECIFICATION.md) | `/api/v1/` REST contract across 15+ resource groups, auth, RBAC, validation, and error envelope |
| [Security Architecture](./docs/SECURITY_ARCHITECTURE.md) | AuthN/AuthZ, RBAC, CSRF, CORS, rate limiting, webhook idempotency, threat model, and security testing |
| [UI/UX Design System](./docs/UI_UX_DESIGN_SYSTEM.md) | Brand palette (`#123B2A`, `#F8F2E8`, `#D99B39`), Outfit & Plus Jakarta Sans typography, tokens, components, route map |
| [Development Roadmap](./docs/DEVELOPMENT_ROADMAP.md) | Dependency-aware Phase 0–15 execution plan with deliverables, DB/API/UI scope, and exit criteria |
| [Testing Strategy](./docs/TESTING_STRATEGY.md) | Unit, integration, contract, E2E (Playwright), security, and load testing strategy |
| [Deployment Strategy](./docs/DEPLOYMENT_STRATEGY.md) | Environments, CI/CD pipeline, MongoDB Atlas, secrets, observability, backup/DR, and scaling path |
| [Risk Register](./docs/RISK_REGISTER.md) | Technical, security, business, compliance, and operational risks with mitigations |

---

## Next Step

Proceed to **Phase 1: Foundation & Design System** after reviewing and approving the Phase 0 blueprints.
