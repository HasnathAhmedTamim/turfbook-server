import { NextFunction, Request, Response } from "express";
import { AUTH_COOKIE } from "../lib/cookies.js";
import { verifyAuthToken } from "../lib/jwt.js";
import { prisma } from "../lib/prisma.js";
import { AppError } from "./errorHandler.js";

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[AUTH_COOKIE] as string | undefined;

    if (!token) {
      throw new AppError("Authentication required", 401);
    }

    const payload = verifyAuthToken(token);
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isBlocked: true,
      },
    });

    if (!user) {
      throw new AppError("Authentication required", 401);
    }

    if (user.isBlocked) {
      throw new AppError("Your account has been blocked", 403);
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}
