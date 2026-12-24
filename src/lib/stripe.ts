import Stripe from "stripe";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";

export function getStripe() {
  if (!env.STRIPE_SECRET_KEY) {
    throw new AppError("Payments are not available yet", 503);
  }

  return new Stripe(env.STRIPE_SECRET_KEY);
}

export function requireWebhookSecret() {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    throw new AppError("Payment webhook is not configured", 503);
  }

  return env.STRIPE_WEBHOOK_SECRET;
}
