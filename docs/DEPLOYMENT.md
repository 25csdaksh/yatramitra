# Deployment Guide (Free-First Stack)

Yatra Mitra is structured for deployment on:
- **Database**: MongoDB Atlas (M0 free tier, subject to current storage/connection limits)
- **Backend API**: Render Web Service (`render.yaml` included)
- **Frontend Web**: Vercel (`apps/web/vercel.json` included)

## 1. MongoDB Atlas Setup
1. Create a free M0 cluster in the Mumbai (`ap-south-1`) region.
2. Create a database user with `readWrite` access to `yatra_mitra`.
3. Configure Network Access (allow your Render service outbound IPs or `0.0.0.0/0` only with strong credentials).
4. Copy the SRV connection string to `MONGODB_URI`.

## 2. Backend Deployment (Render)
1. Connect your GitHub repository to Render and select Blueprint (`render.yaml`).
2. Populate secret environment variables (`MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET`, `CLIENT_ORIGIN`).
3. Leave `DEMO_MODE=true` and `PAYMENT_PROVIDER=demo` until live partner credentials are verified.
4. Confirm health check returns HTTP `200` at `/api/v1/health`.
5. Run the idempotent seed script once from the Render shell if desired:
   `npm run seed -w @yatra-mitra/api`

## 3. Frontend Deployment (Vercel)
1. Import the repo into Vercel with **Root Directory** set to `apps/web`.
2. Build command: `cd ../.. && npm run build:shared && npm run build:web`
3. Output directory: `dist`
4. Set environment variables (public values only — never place secrets in `VITE_*`):
   - `VITE_API_URL=https://<your-render-api>.onrender.com/api/v1`
   - `VITE_APP_NAME=Yatra Mitra`
   - `VITE_DEMO_MODE=true`
   - `VITE_PAYMENT_PROVIDER=demo`

## Free-Tier Limits Notice
- **Render Free Web Services** may spin down after idle periods (cold start latency).
- **MongoDB Atlas M0** enforces storage and operation quotas.
- **Brevo Free Tier** caps daily transactional emails.
- **Gemini Free Tier** applies request-rate quotas; Yatra Mitra automatically falls back to its local rule-based planner if an AI provider fails or is unconfigured.
