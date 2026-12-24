import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";
import { csrfProtection } from "./middleware/csrf.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { bookingRouter } from "./modules/bookings/booking.routes.js";
import { dashboardRouter } from "./modules/dashboards/dashboard.routes.js";
import { paymentRouter } from "./modules/payments/payment.routes.js";
import { handleStripeWebhook } from "./modules/payments/payment.webhook.js";
import { turfRouter } from "./modules/turfs/turf.routes.js";

export const app = express();

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      const allowedOrigins = new Set([
        env.CLIENT_URL,
        "http://localhost:3000",
        ...env.ALLOWED_ORIGINS.split(",").map((value) => value.trim()).filter(Boolean),
      ]);

      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }

      callback(null, false);
    },
    credentials: true,
  })
);
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  async (req, res, next) => {
    try {
      await handleStripeWebhook(req, res);
    } catch (error) {
      next(error);
    }
  }
);
app.use(express.json());
app.use(cookieParser());
app.use(csrfProtection);

app.get("/", (_req, res) => {
  res.json({
    success: true,
    name: "TurfBook API",
    message: "TurfBook backend is running",
    health: "/health",
  });
});

app.get("/health", async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      success: true,
      message: "TurfBook API is running",
      database: "connected",
    });
  } catch (error) {
    next(error);
  }
});

app.use("/api/auth", authRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/admin", adminRouter);
app.use("/api/turfs", turfRouter);
app.use("/api/bookings", bookingRouter);
app.use("/api/payments", paymentRouter);

app.use(errorHandler);
