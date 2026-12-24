export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Yatra Mitra API',
    version: '1.0.0',
    description:
      'Complete REST API for Yatra Mitra — India travel booking platform. All monetary values are integer paise (₹1 = 100 paise). Demo inventory and test payment adapters are clearly marked.',
  },
  servers: [{ url: '/api/v1', description: 'API v1 Base Path' }],
  tags: [
    { name: 'Health' },
    { name: 'Auth' },
    { name: 'Catalog' },
    { name: 'Bookings & Payments' },
    { name: 'Trip Planner' },
    { name: 'User' },
    { name: 'Admin' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'API and database health status',
        responses: { '200': { description: 'Healthy status payload' }, '503': { description: 'Database unavailable' } },
      },
    },
    '/health/live': {
      get: {
        tags: ['Health'],
        summary: 'Liveness probe',
        responses: { '200': { description: 'Process alive' } },
      },
    },
    '/health/ready': {
      get: {
        tags: ['Health'],
        summary: 'Readiness probe with MongoDB ping',
        responses: { '200': { description: 'Ready' }, '503': { description: 'Not ready' } },
      },
    },
    '/auth/register': {
      post: { tags: ['Auth'], summary: 'Register customer account', responses: { '201': { description: 'Registered' } } },
    },
    '/auth/login': {
      post: { tags: ['Auth'], summary: 'Authenticate user and set HttpOnly cookies', responses: { '200': { description: 'Authenticated' } } },
    },
    '/auth/refresh': {
      post: { tags: ['Auth'], summary: 'Rotate refresh token', responses: { '200': { description: 'Refreshed' } } },
    },
    '/auth/logout': {
      post: { tags: ['Auth'], summary: 'Revoke session and clear cookies', responses: { '200': { description: 'Signed out' } } },
    },
    '/auth/me': {
      get: { tags: ['Auth'], summary: 'Get authenticated profile summary', responses: { '200': { description: 'User object' } } },
    },
    '/destinations': {
      get: { tags: ['Catalog'], summary: 'List & filter destinations', responses: { '200': { description: 'Paginated destinations' } } },
    },
    '/destinations/{slug}': {
      get: { tags: ['Catalog'], summary: 'Destination details with hotels, packages & reviews', responses: { '200': { description: 'Destination bundle' } } },
    },
    '/flights': {
      get: { tags: ['Catalog'], summary: 'Search demo flights', responses: { '200': { description: 'Paginated flights' } } },
    },
    '/hotels': {
      get: { tags: ['Catalog'], summary: 'Search demo hotels', responses: { '200': { description: 'Paginated hotels' } } },
    },
    '/hotels/{slugOrId}': {
      get: { tags: ['Catalog'], summary: 'Hotel detail with date-aware room availability', responses: { '200': { description: 'Hotel details' } } },
    },
    '/trains': {
      get: { tags: ['Catalog'], summary: 'Search demo train schedules (non-IRCTC)', responses: { '200': { description: 'Paginated trains' } } },
    },
    '/buses': {
      get: { tags: ['Catalog'], summary: 'Search demo buses', responses: { '200': { description: 'Paginated buses' } } },
    },
    '/buses/{id}/seats': {
      get: { tags: ['Catalog'], summary: 'Interactive bus seat layout with gender & date availability', responses: { '200': { description: 'Seat layout' } } },
    },
    '/cabs': {
      get: { tags: ['Catalog'], summary: 'Search demo cabs with fare breakdown estimate', responses: { '200': { description: 'Cab estimates' } } },
    },
    '/packages': {
      get: { tags: ['Catalog'], summary: 'Explore holiday packages', responses: { '200': { description: 'Paginated packages' } } },
    },
    '/bookings': {
      get: { tags: ['Bookings & Payments'], summary: 'List customer bookings', responses: { '200': { description: 'Bookings' } } },
      post: { tags: ['Bookings & Payments'], summary: 'Create atomic booking with server-side INR pricing', responses: { '201': { description: 'Booking reserved' } } },
    },
    '/bookings/{id}/invoice': {
      get: { tags: ['Bookings & Payments'], summary: 'Download PDF booking invoice', responses: { '200': { description: 'PDF binary' } } },
    },
    '/bookings/{id}/cancel': {
      post: { tags: ['Bookings & Payments'], summary: 'Cancel booking, release inventory, initiate refund', responses: { '200': { description: 'Cancelled' } } },
    },
    '/payments/orders': {
      post: { tags: ['Bookings & Payments'], summary: 'Create payment order in Razorpay test mode or demo adapter', responses: { '201': { description: 'Order created' } } },
    },
    '/payments/verify': {
      post: { tags: ['Bookings & Payments'], summary: 'Cryptographically verify payment signature and confirm booking', responses: { '200': { description: 'Payment verified' } } },
    },
    '/trips/plan': {
      post: { tags: ['Trip Planner'], summary: 'Generate smart budget-aware India trip plan (AI or rule-based fallback)', responses: { '200': { description: 'Trip plan' } } },
    },
    '/trips/{id}/pdf': {
      get: { tags: ['Trip Planner'], summary: 'Download itinerary as PDF', responses: { '200': { description: 'PDF binary' } } },
    },
    '/admin/analytics': {
      get: { tags: ['Admin'], summary: 'Dashboard KPIs and trends (admin/super_admin)', responses: { '200': { description: 'Analytics data' } } },
    },
    '/admin/bookings/export': {
      get: { tags: ['Admin'], summary: 'Export bookings CSV', responses: { '200': { description: 'CSV file' } } },
    },
  },
};
