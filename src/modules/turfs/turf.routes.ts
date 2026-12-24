import { Router } from "express";
import { prisma } from "../../lib/prisma.js";

export const turfRouter = Router();

turfRouter.get("/", async (_req, res, next) => {
  try {
    const turfs = await prisma.turf.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        name: true,
        description: true,
        location: true,
        pricePerHour: true,
        imageUrl: true,
        openHour: true,
        closeHour: true,
      },
    });

    res.json({
      success: true,
      turfs: turfs.map((turf: {
        id: string;
        name: string;
        description: string;
        location: string;
        pricePerHour: { toString(): string };
        imageUrl: string | null;
        openHour: number;
        closeHour: number;
      }) => ({
        ...turf,
        pricePerHour: turf.pricePerHour.toString(),
      })),
    });
  } catch (error) {
    next(error);
  }
});
