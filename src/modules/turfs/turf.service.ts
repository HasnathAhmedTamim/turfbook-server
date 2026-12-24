import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../middleware/errorHandler.js";
import { turfListQuerySchema, turfUpdateSchema, turfWriteSchema } from "./turf.validation.js";

const turfListSelect = {
  id: true,
  name: true,
  description: true,
  location: true,
  pricePerHour: true,
  imageUrl: true,
  openHour: true,
  closeHour: true,
  isActive: true,
  ownerId: true,
  createdAt: true,
} as const;

function serializeTurf<T extends { pricePerHour: { toString(): string } }>(turf: T) {
  return {
    ...turf,
    pricePerHour: turf.pricePerHour.toString(),
  };
}

function canManageTurf(user: { id: string; role: string } | undefined, ownerId: string) {
  if (!user) return false;
  return user.role === "ADMIN" || user.id === ownerId;
}

export async function listPublicTurfs(query: unknown) {
  const filters = turfListQuerySchema.parse(query);
  const where: Prisma.TurfWhereInput = { isActive: true };

  if (filters.q) {
    where.OR = [
      { name: { contains: filters.q, mode: "insensitive" } },
      { location: { contains: filters.q, mode: "insensitive" } },
      { description: { contains: filters.q, mode: "insensitive" } },
    ];
  }

  if (filters.location) {
    where.location = { contains: filters.location, mode: "insensitive" };
  }

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.pricePerHour = {};
    if (filters.minPrice !== undefined) {
      where.pricePerHour.gte = filters.minPrice;
    }
    if (filters.maxPrice !== undefined) {
      where.pricePerHour.lte = filters.maxPrice;
    }
  }

  const orderBy: Prisma.TurfOrderByWithRelationInput =
    filters.sort === "price_asc"
      ? { pricePerHour: "asc" }
      : filters.sort === "price_desc"
        ? { pricePerHour: "desc" }
        : filters.sort === "name"
          ? { name: "asc" }
          : { createdAt: "desc" };

  const skip = (filters.page - 1) * filters.limit;
  const [total, turfs] = await prisma.$transaction([
    prisma.turf.count({ where }),
    prisma.turf.findMany({
      where,
      orderBy,
      skip,
      take: filters.limit,
      select: turfListSelect,
    }),
  ]);

  return {
    turfs: turfs.map(serializeTurf),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    },
  };
}

export async function getPublicTurf(id: string, user?: { id: string; role: string }) {
  const turf = await prisma.turf.findUnique({
    where: { id },
    select: {
      ...turfListSelect,
      owner: { select: { name: true } },
    },
  });

  if (!turf) {
    throw new AppError("Turf not found", 404);
  }

  if (!turf.isActive && !canManageTurf(user, turf.ownerId)) {
    throw new AppError("Turf not found", 404);
  }

  return serializeTurf(turf);
}

export async function listOwnerTurfs(user: { id: string; role: string }) {
  const turfs = await prisma.turf.findMany({
    where: user.role === "ADMIN" ? {} : { ownerId: user.id },
    orderBy: { createdAt: "desc" },
    select: turfListSelect,
  });

  return turfs.map(serializeTurf);
}

export async function createTurf(
  user: { id: string; role: string },
  body: unknown
) {
  if (user.role !== "OWNER" && user.role !== "ADMIN") {
    throw new AppError("You do not have permission to do this", 403);
  }

  const data = turfWriteSchema.parse(body);
  const turf = await prisma.turf.create({
    data: {
      ownerId: user.id,
      name: data.name,
      description: data.description,
      location: data.location,
      pricePerHour: data.pricePerHour,
      imageUrl: data.imageUrl ? data.imageUrl : null,
      openHour: data.openHour,
      closeHour: data.closeHour,
      isActive: data.isActive ?? true,
    },
    select: turfListSelect,
  });

  return serializeTurf(turf);
}

export async function updateTurf(
  user: { id: string; role: string },
  id: string,
  body: unknown
) {
  const existing = await prisma.turf.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError("Turf not found", 404);
  }

  if (!canManageTurf(user, existing.ownerId)) {
    throw new AppError("You can only edit your own turf", 403);
  }

  const data = turfUpdateSchema.parse(body);
  const turf = await prisma.turf.update({
    where: { id },
    data: {
      name: data.name,
      description: data.description,
      location: data.location,
      pricePerHour: data.pricePerHour,
      imageUrl: data.imageUrl ? data.imageUrl : null,
      openHour: data.openHour,
      closeHour: data.closeHour,
      isActive: data.isActive ?? existing.isActive,
    },
    select: turfListSelect,
  });

  return serializeTurf(turf);
}

export async function deleteTurf(user: { id: string; role: string }, id: string) {
  const existing = await prisma.turf.findUnique({
    where: { id },
    include: { _count: { select: { bookings: true } } },
  });

  if (!existing) {
    throw new AppError("Turf not found", 404);
  }

  if (!canManageTurf(user, existing.ownerId)) {
    throw new AppError("You can only delete your own turf", 403);
  }

  if (existing._count.bookings > 0) {
    throw new AppError("This turf has bookings. Hide it instead of deleting.", 409);
  }

  await prisma.turf.delete({ where: { id } });
}
