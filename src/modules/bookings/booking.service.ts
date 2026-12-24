import { BookingStatus, Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../middleware/errorHandler.js";
import { bookingWriteSchema, slotQuerySchema } from "./booking.validation.js";

const blockingStatuses: BookingStatus[] = [
  "PENDING_PAYMENT",
  "PAID",
  "PENDING_APPROVAL",
  "APPROVED",
  "COMPLETED",
];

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

function parseDateOnly(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

function formatDateOnly(value: Date) {
  return value.toISOString().slice(0, 10);
}

function todayValue() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function serializeBooking<
  T extends {
    date: Date;
    totalPrice: { toString(): string };
    turf: { pricePerHour: { toString(): string } };
    payment?: { amount: { toString(): string }; status: string; currency: string } | null;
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

function hoursOverlap(
  startHour: number,
  endHour: number,
  otherStart: number,
  otherEnd: number
) {
  return startHour < otherEnd && endHour > otherStart;
}

async function getActiveTurf(turfId: string) {
  const turf = await prisma.turf.findUnique({ where: { id: turfId } });
  if (!turf || !turf.isActive) {
    throw new AppError("Turf not found", 404);
  }
  return turf;
}

export async function getTurfSlots(turfId: string, query: unknown) {
  const { date } = slotQuerySchema.parse(query);
  const turf = await getActiveTurf(turfId);

  if (date < todayValue()) {
    throw new AppError("Choose today or a later date", 400);
  }

  const bookings = await prisma.booking.findMany({
    where: {
      turfId,
      date: parseDateOnly(date),
      status: { in: blockingStatuses },
    },
    select: { startHour: true, endHour: true },
  });

  const currentHour = new Date().getHours();
  const slots = [];

  for (let hour = turf.openHour; hour < turf.closeHour; hour += 1) {
    const booked = bookings.some((booking) =>
      hoursOverlap(hour, hour + 1, booking.startHour, booking.endHour)
    );
    const past = date === todayValue() && hour <= currentHour;
    slots.push({
      startHour: hour,
      endHour: hour + 1,
      available: !booked && !past,
    });
  }

  return {
    date,
    openHour: turf.openHour,
    closeHour: turf.closeHour,
    pricePerHour: turf.pricePerHour.toString(),
    slots,
  };
}

export async function createBooking(user: AuthUser, body: unknown) {
  if (user.role !== "PLAYER") {
    throw new AppError("Only players can book a turf", 403);
  }

  const data = bookingWriteSchema.parse(body);
  const turf = await getActiveTurf(data.turfId);

  if (data.date < todayValue()) {
    throw new AppError("Choose today or a later date", 400);
  }

  if (data.startHour < turf.openHour || data.endHour > turf.closeHour) {
    throw new AppError("Choose a slot inside the turf open hours", 400);
  }

  if (data.date === todayValue() && data.startHour <= new Date().getHours()) {
    throw new AppError("Choose a later time slot", 400);
  }

  const hours = data.endHour - data.startHour;
  const totalPrice = new Prisma.Decimal(turf.pricePerHour).mul(hours);

  try {
    const booking = await prisma.$transaction(
      async (tx) => {
        const overlap = await tx.booking.findFirst({
          where: {
            turfId: turf.id,
            date: parseDateOnly(data.date),
            status: { in: blockingStatuses },
            startHour: { lt: data.endHour },
            endHour: { gt: data.startHour },
          },
        });

        if (overlap) {
          throw new AppError("This slot is already booked", 409);
        }

        return tx.booking.create({
          data: {
            turfId: turf.id,
            playerId: user.id,
            date: parseDateOnly(data.date),
            startHour: data.startHour,
            endHour: data.endHour,
            totalPrice,
            status: "PENDING_PAYMENT",
          },
          include: bookingInclude,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    return serializeBooking(booking);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError("This slot is already booked", 409);
  }
}

export async function listPlayerBookings(user: AuthUser) {
  const bookings = await prisma.booking.findMany({
    where: { playerId: user.id },
    orderBy: [{ date: "desc" }, { startHour: "desc" }],
    include: bookingInclude,
  });

  return bookings.map(serializeBooking);
}

export async function listOwnerBookings(user: AuthUser) {
  const bookings = await prisma.booking.findMany({
    where: user.role === "ADMIN" ? {} : { turf: { ownerId: user.id } },
    orderBy: [{ date: "desc" }, { startHour: "desc" }],
    include: bookingInclude,
  });

  return bookings.map(serializeBooking);
}

async function getBookingOrThrow(id: string) {
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: bookingInclude,
  });

  if (!booking) {
    throw new AppError("Booking not found", 404);
  }

  return booking;
}

function canManageTurfBooking(user: AuthUser, ownerId: string) {
  return user.role === "ADMIN" || user.id === ownerId;
}

export async function cancelBooking(user: AuthUser, id: string) {
  const booking = await getBookingOrThrow(id);
  const isPlayer = booking.playerId === user.id;
  const isOwner = canManageTurfBooking(user, booking.turf.ownerId);

  if (!isPlayer && !isOwner) {
    throw new AppError("You can only cancel your own booking", 403);
  }

  if (booking.status === "CANCELLED") {
    throw new AppError("This booking is already cancelled", 400);
  }

  if (booking.status === "COMPLETED") {
    throw new AppError("A completed booking cannot be cancelled", 400);
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: { status: "CANCELLED" },
    include: bookingInclude,
  });

  return serializeBooking(updated);
}

export async function approveBooking(user: AuthUser, id: string) {
  const booking = await getBookingOrThrow(id);

  if (!canManageTurfBooking(user, booking.turf.ownerId)) {
    throw new AppError("You can only manage bookings for your own turf", 403);
  }

  if (booking.status !== "PENDING_APPROVAL" && booking.status !== "PAID") {
    throw new AppError("This booking is not waiting for approval", 400);
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: { status: "APPROVED" },
    include: bookingInclude,
  });

  return serializeBooking(updated);
}

export async function declineBooking(user: AuthUser, id: string) {
  const booking = await getBookingOrThrow(id);

  if (!canManageTurfBooking(user, booking.turf.ownerId)) {
    throw new AppError("You can only manage bookings for your own turf", 403);
  }

  if (
    booking.status !== "PENDING_PAYMENT" &&
    booking.status !== "PAID" &&
    booking.status !== "PENDING_APPROVAL"
  ) {
    throw new AppError("This booking cannot be declined", 400);
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: { status: "CANCELLED" },
    include: bookingInclude,
  });

  return serializeBooking(updated);
}
