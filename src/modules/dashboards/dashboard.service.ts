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

function startOfToday() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

function startOfLastSevenDays() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() - 6));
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
  const weekStart = startOfLastSevenDays();
  const [totalBookings, upcomingBookings, paidBookings, succeededPayments, recentBookings, activity] =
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
      prisma.booking.findMany({
        where: {
          playerId: user.id,
          createdAt: { gte: weekStart },
        },
        select: { createdAt: true, status: true },
      }),
    ]);
  const weeklyActivity = Array.from({ length: 7 }).map((_, index) => {
    const date = new Date(weekStart);
    date.setUTCDate(date.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    return {
      date: key,
      label: date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
      bookings: activity.filter((item) => formatDate(item.createdAt) === key).length,
    };
  });

  return {
    totalBookings,
    upcomingBookings,
    paidBookings,
    totalSpent: sumAmounts(succeededPayments),
    recentBookings: recentBookings.map(serializeBooking),
    weeklyActivity,
  };
}

export async function getOwnerDashboard(user: { id: string }) {
  const today = todayDate();
  const weekStart = startOfLastSevenDays();
  const [
    totalTurfs,
    activeTurfs,
    pendingRequests,
    upcomingBookings,
    succeededPayments,
    recentRequests,
    weeklyBookings,
    todayRevenuePayments,
    approvedRequests,
    cancelledRequests,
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
    prisma.booking.findMany({
      where: {
        turf: { ownerId: user.id },
        createdAt: { gte: weekStart },
      },
      select: { createdAt: true, status: true },
    }),
    prisma.payment.findMany({
      where: {
        status: "SUCCEEDED",
        booking: {
          turf: { ownerId: user.id },
          date: { gte: today },
        },
      },
      select: { amount: true },
    }),
    prisma.booking.count({
      where: { turf: { ownerId: user.id }, status: "APPROVED" },
    }),
    prisma.booking.count({
      where: { turf: { ownerId: user.id }, status: "CANCELLED" },
    }),
  ]);

  const weeklyActivity = Array.from({ length: 7 }).map((_, index) => {
    const date = new Date(weekStart);
    date.setUTCDate(date.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    return {
      date: key,
      label: date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
      bookings: weeklyBookings.filter((item) => formatDate(item.createdAt) === key).length,
    };
  });

  return {
    totalTurfs,
    activeTurfs,
    pendingRequests,
    upcomingBookings,
    totalRevenue: sumAmounts(succeededPayments),
    recentRequests: recentRequests.map(serializeBooking),
    todayRevenue: sumAmounts(todayRevenuePayments),
    approvedRequests,
    cancelledRequests,
    weeklyActivity,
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
    playerUsers,
    ownerUsers,
    adminUsers,
    pendingBookings,
    approvedBookings,
    cancelledBookings,
    weeklyBookings,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isBlocked: true } }),
    prisma.turf.count(),
    prisma.turf.count({ where: { isActive: true } }),
    prisma.booking.count(),
    prisma.payment.count(),
    prisma.payment.findMany({ where: { status: "SUCCEEDED" }, select: { amount: true } }),
    prisma.user.count({ where: { role: "PLAYER" } }),
    prisma.user.count({ where: { role: "OWNER" } }),
    prisma.user.count({ where: { role: "ADMIN" } }),
    prisma.booking.count({
      where: { status: { in: ["PENDING_PAYMENT", "PENDING_APPROVAL", "PAID"] } },
    }),
    prisma.booking.count({ where: { status: "APPROVED" } }),
    prisma.booking.count({ where: { status: "CANCELLED" } }),
    prisma.booking.findMany({
      where: { createdAt: { gte: startOfLastSevenDays() } },
      select: { createdAt: true },
    }),
  ]);

  const weekStart = startOfLastSevenDays();
  const weeklyActivity = Array.from({ length: 7 }).map((_, index) => {
    const date = new Date(weekStart);
    date.setUTCDate(date.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    return {
      date: key,
      label: date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
      bookings: weeklyBookings.filter((item) => formatDate(item.createdAt) === key).length,
    };
  });

  return {
    totalUsers,
    blockedUsers,
    totalTurfs,
    activeTurfs,
    totalBookings,
    totalPayments,
    totalRevenue: sumAmounts(succeededPayments),
    playerUsers,
    ownerUsers,
    adminUsers,
    pendingBookings,
    approvedBookings,
    cancelledBookings,
    weeklyActivity,
  };
}
