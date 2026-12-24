import { z } from "zod";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date");

const hourSchema = z.coerce.number().int().min(0).max(24);

export const slotQuerySchema = z.object({
  date: dateSchema,
});

export const bookingWriteSchema = z
  .object({
    turfId: z.string().trim().min(1, "Turf is required"),
    date: dateSchema,
    startHour: hourSchema.max(23),
    endHour: hourSchema.min(1),
  })
  .refine((value) => value.endHour > value.startHour, {
    message: "End hour must be after start hour",
    path: ["endHour"],
  });
