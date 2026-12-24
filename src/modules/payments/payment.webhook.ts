import { Request, Response } from "express";
import Stripe from "stripe";
import { getStripe, requireWebhookSecret } from "../../lib/stripe.js";
import { AppError } from "../../middleware/errorHandler.js";
import { fulfillCheckoutSession, markPaymentFailed } from "./payment.service.js";

export async function handleStripeWebhook(req: Request, res: Response) {
  const signature = req.get("stripe-signature");
  if (!signature) {
    throw new AppError("Missing Stripe signature", 400);
  }

  const stripe = getStripe();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body as Buffer,
      signature,
      requireWebhookSecret()
    );
  } catch {
    throw new AppError("Invalid Stripe signature", 400);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.payment_status === "paid") {
      await fulfillCheckoutSession(session.id);
    }
  }

  if (
    event.type === "checkout.session.expired" ||
    event.type === "checkout.session.async_payment_failed"
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    if (event.type === "checkout.session.async_payment_failed") {
      await markPaymentFailed(session.id);
    }
  }

  res.json({ received: true });
}
