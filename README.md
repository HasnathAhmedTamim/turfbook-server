# TurfBook Server

Express backend for TurfBook, a turf booking system.

## Tech Stack
- Node.js
- Express
- TypeScript
- PostgreSQL
- Prisma

## Setup
```bash
npm install
cp .env.example .env
npx prisma migrate dev
npm run dev
```

API runs at `http://localhost:5000`.

Health check: `GET /health`

## Environment Variables
- `PORT`
- `NODE_ENV`
- `CLIENT_URL`
- `DATABASE_URL`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `GOOGLE_CLIENT_ID`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`

## Current Status
Project foundation is ready. Auth, turf CRUD, booking, and payments are not implemented yet.
