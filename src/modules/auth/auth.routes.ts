import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import {
  getCsrfToken,
  getMe,
  googleCallback,
  login,
  logout,
  register,
  startGoogleLogin,
} from "./auth.controller.js";

export const authRouter = Router();

authRouter.get("/csrf", getCsrfToken);
authRouter.post("/register", register);
authRouter.post("/login", login);
authRouter.get("/google", startGoogleLogin);
authRouter.get("/google/callback", googleCallback);
authRouter.post("/logout", logout);
authRouter.get("/me", authenticate, getMe);
