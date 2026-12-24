import { NextFunction, Request, Response } from "express";
import { Role } from "../generated/prisma/enums.js";
import { AppError } from "./errorHandler.js";

export function authorize(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError("Authentication required", 401));
    }

    if (!roles.includes(req.user.role)) {
      return next(new AppError("You do not have permission to do this", 403));
    }

    return next();
  };
}
