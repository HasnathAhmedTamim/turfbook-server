# TurfBook Server

Express and Prisma API for the TurfBook turf booking platform.

## Live links
- API: https://turfbook-server-2huy.onrender.com (health: `/health`). The free Render instance sleeps when idle, so the first request can take about 50 seconds.
- Client app: https://turfbook-client-ten.vercel.app
- Client repo: https://github.com/HasnathAhmedTamim/turfbook-client
- Server repo: https://github.com/HasnathAhmedTamim/turfbook-server

## Roles
| Role | Access |
|---|---|
| PLAYER | Browse turfs, book and pay for slots, view and cancel own bookings |
| OWNER | CRUD on own turfs, approve or decline requests for own turfs |
| ADMIN | All users (change role, block), all turfs, all bookings, all payments |

Access is enforced here with `authenticate` and `authorize(...)` middleware plus ownership checks (`canManageTurf`, `canManageTurfBooking`).

## Key design decisions
- **No double booking:** a booking holds an hourly slot, and overlapping active bookings for the same turf and time are rejected with `409`.
- **Server-side payment verification:** the client never marks a booking paid. The Stripe webhook and `POST /api/payments/confirm` both check the Checkout session with Stripe before the booking becomes `PAID`.
- **JWT in an HttpOnly cookie** with a CSRF double-submit token, so scripts cannot read the token.

## Features

- JWT cookie authentication with CSRF and blocked-user checks
- Google OAuth authorization-code flow with state, nonce, and PKCE
- Player, owner, and admin roles
- Public turf search, filtering, sorting, pagination, and details
- Owner turf CRUD with ownership checks
- Hourly booking overlap protection
- Player booking history and cancel flow
- Owner approve and decline flow
- Stripe Checkout, webhook, and server-side payment verification
- Player, owner, and admin dashboard stats
- Admin user role, block/unblock, and payment management

## Stack

- Node.js 24
- Express 5
- TypeScript
- PostgreSQL
- Prisma 7
- Stripe
- Google OAuth

## Local setup

```bash
npm install
cp .env.example .env
npx prisma migrate dev
npm run prisma:seed
npm run dev
```

The API runs at `http://localhost:5000`.

## API checks

- Health: `GET /health`
- Auth: `/api/auth/*`
- Turfs: `/api/turfs/*`
- Bookings: `/api/bookings/*`
- Payments: `/api/payments/*`
- Dashboards: `/api/dashboard/*`
- Admin tools: `/api/admin/*`

## Environment variables

- `PORT`
- `NODE_ENV`
- `CLIENT_URL`
- `DATABASE_URL`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_CALLBACK_URL`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `SEED_PASSWORD` (optional; defaults to `Test1234!`)

## Seed accounts

```bash
npm run prisma:seed
```

This creates or updates these test accounts and a set of sample Dhaka turfs owned by the owner account:

| Role | Email | Password |
| --- | --- | --- |
| PLAYER | `player@turfbook.test` | `Test1234!` |
| OWNER | `owner@turfbook.test` | `Test1234!` |
| ADMIN | `admin@turfbook.test` | `Test1234!` |

Set `SEED_PASSWORD` to use a different password. The seed script does not create bookings or payments.

## Render deployment

`render.yaml` defines the web service. Configure `DATABASE_URL`, `CLIENT_URL`, Google credentials, and Stripe credentials in Render. Set `GOOGLE_CALLBACK_URL` to:

`https://<turfbook-client-domain>/api/auth/google/callback`

The Stripe webhook must point directly to:

`https://<turfbook-server-domain>/api/payments/webhook`
