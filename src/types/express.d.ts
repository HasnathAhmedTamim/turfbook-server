import { Role } from "../generated/prisma/enums.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        name: string;
        email: string;
        role: Role;
        isBlocked: boolean;
      };
    }
  }
}

export {};
