import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { AppError } from "../../middleware/errorHandler.js";
import { prisma } from "../../lib/prisma.js";

export const adminRouter = Router();

const roleSchema = z.object({
  role: z.enum(["PLAYER", "OWNER", "ADMIN"]),
});

const blockSchema = z.object({
  isBlocked: z.boolean(),
});

adminRouter.use(authenticate, authorize("ADMIN"));

adminRouter.get("/users", async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isBlocked: true,
        createdAt: true,
      },
    });
    res.json({
      success: true,
      users: users.map((user) => ({
        ...user,
        createdAt: user.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/users/:id/role", async (req, res, next) => {
  try {
    if (req.params.id === req.user!.id) {
      throw new AppError("You cannot change your own role", 400);
    }

    const data = roleSchema.parse(req.body);
    const user = await prisma.user.update({
      where: { id: String(req.params.id) },
      data: { role: data.role },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isBlocked: true,
        createdAt: true,
      },
    });

    res.json({
      success: true,
      user: { ...user, createdAt: user.createdAt.toISOString() },
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/users/:id/block", async (req, res, next) => {
  try {
    if (req.params.id === req.user!.id) {
      throw new AppError("You cannot block or unblock your own account", 400);
    }

    const data = blockSchema.parse(req.body);
    const user = await prisma.user.update({
      where: { id: String(req.params.id) },
      data: { isBlocked: data.isBlocked },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isBlocked: true,
        createdAt: true,
      },
    });

    res.json({
      success: true,
      user: { ...user, createdAt: user.createdAt.toISOString() },
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/payments", async (_req, res, next) => {
  try {
    const payments = await prisma.payment.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        booking: {
          include: {
            turf: { select: { id: true, name: true, location: true } },
            player: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    res.json({
      success: true,
      payments: payments.map((payment) => ({
        id: payment.id,
        bookingId: payment.bookingId,
        amount: payment.amount.toString(),
        currency: payment.currency,
        status: payment.status,
        createdAt: payment.createdAt.toISOString(),
        booking: {
          id: payment.booking.id,
          date: payment.booking.date.toISOString().slice(0, 10),
          startHour: payment.booking.startHour,
          endHour: payment.booking.endHour,
          turf: payment.booking.turf,
          player: payment.booking.player,
        },
      })),
    });
  } catch (error) {
    next(error);
  }
});
