import { z } from "zod";

export const checkoutSchema = z.object({
  bookingId: z.string().trim().min(1, "Booking is required"),
});

export const confirmPaymentSchema = z.object({
  sessionId: z.string().trim().min(1, "Payment session is required"),
});
