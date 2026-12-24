import { prisma } from "../../lib/prisma.js";

function todayDate() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

function formatDate(value: Date) {
  return value.toISOString().slice(0, 10);
}

function sumAmounts(values: Array<{ amount: { toString(): string } }>) {
  return values.reduce((total, value) => total + Number(value.amount.toString()), 0);
}

function serializeBooking(booking: {
  id: string;
  date: Date;
  startHour: number;
  endHour: number;
  totalPrice: { toString(): string };
  status: string;
  turf: { id: string; name: string; location: string };
  player?: { id: string; name: string; email: string };
}) {
  return {
    ...booking,
    date: formatDate(booking.date),
    totalPrice: booking.totalPrice.toString(),
  };
}

export async function getPlayerDashboard(user: { id: string }) {
  const today = todayDate();
  const [totalBookings, upcomingBookings, paidBookings, succeededPayments, recentBookings] =
    await Promise.all([
      prisma.booking.count({ where: { playerId: user.id } }),
      prisma.booking.count({
        where: {
          playerId: user.id,
          date: { gte: today },
          status: { in: ["PAID", "PENDING_APPROVAL", "APPROVED"] },
        },
      }),
      prisma.booking.count({
        where: {
          playerId: user.id,
          status: { in: ["PAID", "PENDING_APPROVAL", "APPROVED", "COMPLETED"] },
        },
      }),
      prisma.payment.findMany({
        where: { status: "SUCCEEDED", booking: { playerId: user.id } },
        select: { amount: true },
      }),
      prisma.booking.findMany({
        where: { playerId: user.id },
        orderBy: [{ date: "desc" }, { startHour: "desc" }],
        take: 5,
        include: {
          turf: { select: { id: true, name: true, location: true } },
        },
      }),
    ]);

  return {
    totalBookings,
    upcomingBookings,
    paidBookings,
    totalSpent: sumAmounts(succeededPayments),
    recentBookings: recentBookings.map(serializeBooking),
  };
}

export async function getOwnerDashboard(user: { id: string }) {
  const today = todayDate();
  const [
    totalTurfs,
    activeTurfs,
    pendingRequests,
    upcomingBookings,
    succeededPayments,
    recentRequests,
  ] = await Promise.all([
    prisma.turf.count({ where: { ownerId: user.id } }),
    prisma.turf.count({ where: { ownerId: user.id, isActive: true } }),
    prisma.booking.count({
      where: {
        turf: { ownerId: user.id },
        status: { in: ["PENDING_PAYMENT", "PAID", "PENDING_APPROVAL"] },
      },
    }),
    prisma.booking.count({
      where: {
        turf: { ownerId: user.id },
        date: { gte: today },
        status: { in: ["PAID", "PENDING_APPROVAL", "APPROVED"] },
      },
    }),
    prisma.payment.findMany({
      where: { status: "SUCCEEDED", booking: { turf: { ownerId: user.id } } },
      select: { amount: true },
    }),
    prisma.booking.findMany({
      where: { turf: { ownerId: user.id } },
      orderBy: [{ createdAt: "desc" }],
      take: 5,
      include: {
        turf: { select: { id: true, name: true, location: true } },
        player: { select: { id: true, name: true, email: true } },
      },
    }),
  ]);

  return {
    totalTurfs,
    activeTurfs,
    pendingRequests,
    upcomingBookings,
    totalRevenue: sumAmounts(succeededPayments),
    recentRequests: recentRequests.map(serializeBooking),
  };
}

export async function getAdminDashboard() {
  const [
    totalUsers,
    blockedUsers,
    totalTurfs,
    activeTurfs,
    totalBookings,
    totalPayments,
    succeededPayments,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isBlocked: true } }),
    prisma.turf.count(),
    prisma.turf.count({ where: { isActive: true } }),
    prisma.booking.count(),
    prisma.payment.count(),
    prisma.payment.findMany({ where: { status: "SUCCEEDED" }, select: { amount: true } }),
  ]);

  return {
    totalUsers,
    blockedUsers,
    totalTurfs,
    activeTurfs,
    totalBookings,
    totalPayments,
    totalRevenue: sumAmounts(succeededPayments),
  };
}
