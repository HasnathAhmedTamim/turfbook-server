import { z } from "zod";

const hourSchema = z.coerce.number().int().min(0).max(23);

export const turfListQuerySchema = z
  .object({
    q: z.string().trim().max(80).optional(),
    location: z.string().trim().max(80).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    sort: z.enum(["newest", "price_asc", "price_desc", "name"]).default("newest"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(24).default(9),
  })
  .refine(
    (value) =>
      value.minPrice === undefined ||
      value.maxPrice === undefined ||
      value.maxPrice >= value.minPrice,
    {
      message: "Maximum price must be greater than or equal to minimum price",
      path: ["maxPrice"],
    }
  );

export const turfWriteSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
    description: z
      .string()
      .trim()
      .min(10, "Description must be at least 10 characters")
      .max(1000),
    location: z.string().trim().min(2, "Location must be at least 2 characters").max(80),
    pricePerHour: z.coerce.number().positive("Price must be greater than 0"),
    imageUrl: z
      .string()
      .trim()
      .url("Enter a valid image URL")
      .optional()
      .or(z.literal("")),
    openHour: hourSchema.default(6),
    closeHour: z.coerce.number().int().min(1).max(24).default(23),
    isActive: z.boolean().optional(),
  })
  .refine((value) => value.closeHour > value.openHour, {
    message: "Close hour must be after open hour",
    path: ["closeHour"],
  });

export const turfUpdateSchema = turfWriteSchema;
