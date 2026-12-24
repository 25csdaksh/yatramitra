# API Overview (`/api/v1`)

Interactive OpenAPI 3.0.3 documentation is served live by the API:
- **Swagger UI**: `GET /api/docs`
- **OpenAPI JSON**: `GET /api/docs.json`

## Response Envelope

Success:
```json
{
  "success": true,
  "message": "Optional message",
  "data": {},
  "meta": { "page": 1, "limit": 12, "total": 42, "totalPages": 4, "hasNext": true, "hasPrev": false },
  "demoMode": true
}
```

Error:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please check the submitted fields.",
    "details": {}
  }
}
```

## Key Endpoint Groups

| Group | Prefix | Notes |
| :--- | :--- | :--- |
| Health | `GET /health` | Service, DB mode, provider status |
| Auth | `/auth/*` | Register, login, refresh rotation, logout, verify email, forgot/reset password, CSRF |
| Catalog | `/destinations`, `/flights`, `/hotels`, `/trains`, `/buses`, `/cabs`, `/packages`, `/coupons`, `/newsletter/subscribe` | Public search & filtering with pagination |
| Bookings | `/bookings/*` | Atomic reserve, history, detail, PDF invoice, cancellation |
| Payments & Refunds | `/payments/*`, `/refunds` | Server-priced orders, HMAC verification, demo checkout proof, Razorpay webhook |
| AI Trip Planner | `/trips/*` | Plan generation, saved trips, regenerate, day edit, destination swap, PDF export |
| User | `/users/profile`, `/favorites`, `/reviews`, `/notifications`, `/support` | Customer dashboard APIs |
| Admin | `/admin/*` | RBAC-protected KPIs, CSV export, users, bookings, refunds, reviews, support, inventory CRUD, audit logs |
