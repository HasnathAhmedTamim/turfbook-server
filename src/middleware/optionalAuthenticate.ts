import { NextFunction, Request, Response } from "express";
import { AUTH_COOKIE } from "../lib/cookies.js";
import { verifyAuthToken } from "../lib/jwt.js";
import { prisma } from "../lib/prisma.js";

export async function optionalAuthenticate(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  try {
    const token = req.cookies?.[AUTH_COOKIE] as string | undefined;
    if (!token) {
      return next();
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

    if (user && !user.isBlocked) {
      req.user = user;
    }

    return next();
  } catch {
    return next();
  }
}
