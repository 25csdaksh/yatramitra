# Deployment Strategy — YatraMitra

**Version:** 1.0 (Phase 0 Blueprint)

---

## 1. Environments

| Environment | Purpose | Database | Payment | AI | Email |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Development** | Local dev | Local / Atlas Dev | `mock` | `rule_based` (or OpenAI dev key) | `console` |
| **Staging** | Pre-prod QA & E2E | Atlas Staging | Razorpay Test Mode | OpenAI + fallback | Resend Sandbox |
| **Production** | Live India/Global | Atlas M10+ Dedicated | Razorpay Live Mode | OpenAI + fallback | Resend Verified Domain |

---

## 2. Hosting & Infrastructure Architecture

- **Frontend (Static SPA):** Deployed to CDN-backed edge hosting (e.g., Vercel / Cloudflare Pages) with Brotli/Gzip compression, immutable hashed asset caching (`Cache-Control: max-age=31536000, immutable`), and SPA fallback routing.
- **Backend (Node.js API + Worker):** Containerized (Docker) or managed Node PaaS (e.g., Railway / Render / AWS ECS) behind a TLS-terminating load balancer. Background job worker runs as a separate process or dedicated worker dyno reading from `BackgroundJob`.
- **Database:** MongoDB Atlas (India region, e.g., `ap-south-1` Mumbai for low India latency) with TLS 1.2+, IP allowlisting / VPC peering, and automated daily snapshots + Point-in-Time Recovery (PITR).
- **Cache / Rate Limit Store:** Managed Redis (Upstash / Redis Cloud in `ap-south-1`) for distributed rate limiting and inventory response caching across multiple backend instances.

---

## 3. CI/CD Pipeline (GitHub Actions)

1. **On Pull Request:** Install -> Typecheck (`shared`, `backend`, `frontend`) -> Lint -> Unit & Integration Tests -> Build check.
2. **On Merge to `staging`:** Run full suite + Playwright E2E against staging -> Deploy Staging -> Run `/api/v1/health` smoke check.
3. **On Release Tag (`v*.*.*`):** Manual approval gate -> Build & Deploy Production -> Run index sync script -> Verify `/api/v1/health` & synthetic read checks.

---

## 4. Observability, Backups & Scaling

- **Structured Logs:** Pino JSON logs shipped to centralized log viewer; correlation via `X-Request-Id`.
- **Error Tracking:** Sentry SDK on both Frontend (React ErrorBoundary) and Backend (Express error middleware).
- **Alerting:** Alerts on 5xx spike (> 1%), p95 latency > 1s, MongoDB connection pool exhaustion, or `BackgroundJob` dead-letter growth.
- **Backups & DR:** Atlas automated snapshots (retained 14 days) + PITR; quarterly restore drill in staging.
