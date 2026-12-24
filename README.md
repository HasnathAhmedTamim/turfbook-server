# TurfBook Server

Express and Prisma API for the TurfBook turf booking platform.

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

This creates or updates only these test accounts:

| Role | Email | Password |
| --- | --- | --- |
| PLAYER | `player@turfbook.test` | `Test1234!` |
| OWNER | `owner@turfbook.test` | `Test1234!` |
| ADMIN | `admin@turfbook.test` | `Test1234!` |

Set `SEED_PASSWORD` to use a different password. The seed script does not add invented turfs or bookings.

## Render deployment

`render.yaml` defines the web service. Configure `DATABASE_URL`, `CLIENT_URL`, Google credentials, and Stripe credentials in Render. Set `GOOGLE_CALLBACK_URL` to:

`https://<turfbook-client-domain>/api/auth/google/callback`

The Stripe webhook must point directly to:

`https://<turfbook-server-domain>/api/payments/webhook`
