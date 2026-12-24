import { Prisma } from "../../generated/prisma/client.js";
import { env } from "../../config/env.js";
import { prisma } from "../../lib/prisma.js";
import { getStripe } from "../../lib/stripe.js";
import { AppError } from "../../middleware/errorHandler.js";
import { checkoutSchema, confirmPaymentSchema } from "./payment.validation.js";

const PAYMENT_CURRENCY = "bdt";

const bookingInclude = {
  turf: {
    select: {
      id: true,
      name: true,
      location: true,
      ownerId: true,
      pricePerHour: true,
    },
  },
  player: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
  payment: {
    select: {
      status: true,
      amount: true,
      currency: true,
    },
  },
} as const;

type AuthUser = { id: string; role: string };

function formatDateOnly(value: Date) {
  return value.toISOString().slice(0, 10);
}

function serializeBooking<
  T extends {
    date: Date;
    totalPrice: { toString(): string };
    turf: { pricePerHour: { toString(): string } };
    payment: { amount: { toString(): string }; status: string; currency: string } | null;
  },
>(booking: T) {
  return {
    ...booking,
    date: formatDateOnly(booking.date),
    totalPrice: booking.totalPrice.toString(),
    turf: {
      ...booking.turf,
      pricePerHour: booking.turf.pricePerHour.toString(),
    },
    payment: booking.payment
      ? {
          ...booking.payment,
          amount: booking.payment.amount.toString(),
        }
      : null,
  };
}

function toStripeAmount(totalPrice: Prisma.Decimal) {
  return totalPrice.mul(100).toDecimalPlaces(0).toNumber();
}

async function getPlayerBooking(user: AuthUser, bookingId: string) {
  if (user.role !== "PLAYER") {
    throw new AppError("Only players can pay for a booking", 403);
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { turf: true, payment: true, player: { select: { email: true } } },
  });

  if (!booking || booking.playerId !== user.id) {
    throw new AppError("Booking not found", 404);
  }

  return booking;
}

async function assertSlotStillFree(booking: {
  id: string;
  turfId: string;
  date: Date;
  startHour: number;
  endHour: number;
}) {
  const overlap = await prisma.booking.findFirst({
    where: {
      id: { not: booking.id },
      turfId: booking.turfId,
      date: booking.date,
      status: { in: ["PENDING_PAYMENT", "PAID", "PENDING_APPROVAL", "APPROVED", "COMPLETED"] },
      startHour: { lt: booking.endHour },
      endHour: { gt: booking.startHour },
    },
  });

  if (overlap) {
    throw new AppError("This slot is no longer available", 409);
  }
}

export async function fulfillCheckoutSession(sessionId: string) {
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  const bookingId = session.metadata?.bookingId || session.client_reference_id;

  if (!bookingId) {
    throw new AppError("Payment session is missing a booking", 400);
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { payment: true, turf: true, player: true },
  });

  if (!booking || !booking.payment || booking.payment.stripeSessionId !== session.id) {
    throw new AppError("Payment record not found", 404);
  }

  if (booking.status === "CANCELLED") {
    throw new AppError("This booking was cancelled", 400);
  }

  if (
    booking.payment.status === "SUCCEEDED" ||
    booking.status === "PAID" ||
    booking.status === "PENDING_APPROVAL" ||
    booking.status === "APPROVED" ||
    booking.status === "COMPLETED"
  ) {
    const current = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
      include: bookingInclude,
    });
    return serializeBooking(current);
  }

  if (session.payment_status !== "paid") {
    throw new AppError("Payment is not complete yet", 400);
  }

  const expectedAmount = toStripeAmount(new Prisma.Decimal(booking.totalPrice));
  if (session.amount_total !== expectedAmount || session.currency !== PAYMENT_CURRENCY) {
    throw new AppError("Payment amount does not match this booking", 400);
  }

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: booking.payment!.id },
      data: {
        status: "SUCCEEDED",
        stripePaymentIntentId: paymentIntentId,
      },
    });

    return tx.booking.update({
      where: { id: booking.id },
      data: { status: "PENDING_APPROVAL" },
      include: bookingInclude,
    });
  });

  return serializeBooking(updated);
}

export async function markPaymentFailed(sessionId: string) {
  const payment = await prisma.payment.findUnique({
    where: { stripeSessionId: sessionId },
    include: { booking: true },
  });

  if (!payment || payment.status === "SUCCEEDED") {
    return;
  }

  if (payment.booking.status === "CANCELLED" || payment.booking.status === "COMPLETED") {
    return;
  }

  await prisma.$transaction([
    prisma.payment.update({
      where: { id: payment.id },
      data: { status: "FAILED" },
    }),
    prisma.booking.update({
      where: { id: payment.bookingId },
      data: { status: "PAYMENT_FAILED" },
    }),
  ]);
}

export async function createCheckoutSession(user: AuthUser, body: unknown) {
  const { bookingId } = checkoutSchema.parse(body);
  const booking = await getPlayerBooking(user, bookingId);

  if (booking.status !== "PENDING_PAYMENT" && booking.status !== "PAYMENT_FAILED") {
    throw new AppError("This booking is not waiting for payment", 400);
  }

  if (booking.status === "PAYMENT_FAILED") {
    await assertSlotStillFree(booking);
    await prisma.booking.update({
      where: { id: booking.id },
      data: { status: "PENDING_PAYMENT" },
    });
  }

  const stripe = getStripe();
  const amount = toStripeAmount(new Prisma.Decimal(booking.totalPrice));

  if (booking.payment?.status === "PENDING") {
    try {
      const existing = await stripe.checkout.sessions.retrieve(booking.payment.stripeSessionId);
      if (existing.status === "open" && existing.url) {
        return { url: existing.url, sessionId: existing.id };
      }
      if (existing.payment_status === "paid") {
        const confirmed = await fulfillCheckoutSession(existing.id);
        return { url: null, sessionId: existing.id, booking: confirmed };
      }
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
    }
  }

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    success_url: `${env.CLIENT_URL}/dashboard/bookings/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.CLIENT_URL}/dashboard/bookings?payment=cancelled`,
    client_reference_id: booking.id,
    customer_email: booking.player.email,
    metadata: {
      bookingId: booking.id,
      playerId: user.id,
    },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: PAYMENT_CURRENCY,
          unit_amount: amount,
          product_data: {
            name: `${booking.turf.name} booking`,
            description: `${booking.startHour}:00 – ${booking.endHour}:00`,
          },
        },
      },
    ],
  });

  if (!session.url) {
    throw new AppError("Could not start payment", 500);
  }

  await prisma.payment.upsert({
    where: { bookingId: booking.id },
    update: {
      stripeSessionId: session.id,
      stripePaymentIntentId: null,
      amount: booking.totalPrice,
      currency: PAYMENT_CURRENCY,
      status: "PENDING",
    },
    create: {
      bookingId: booking.id,
      stripeSessionId: session.id,
      amount: booking.totalPrice,
      currency: PAYMENT_CURRENCY,
      status: "PENDING",
    },
  });

  return { url: session.url, sessionId: session.id };
}

export async function confirmCheckoutSession(user: AuthUser, body: unknown) {
  const { sessionId } = confirmPaymentSchema.parse(body);
  const payment = await prisma.payment.findUnique({
    where: { stripeSessionId: sessionId },
    include: { booking: true },
  });

  if (!payment || payment.booking.playerId !== user.id) {
    throw new AppError("Payment not found", 404);
  }

  return fulfillCheckoutSession(sessionId);
}
