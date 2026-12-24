import crypto from "crypto";
import { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { CSRF_COOKIE, setCsrfCookie } from "../lib/cookies.js";
import { AppError } from "./errorHandler.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function issueCsrfToken(req: Request, res: Response) {
  const existing = req.cookies?.[CSRF_COOKIE] as string | undefined;
  const token = existing || crypto.randomBytes(32).toString("hex");

  if (!existing) {
    setCsrfCookie(res, token);
  }

  return token;
}

export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) {
    issueCsrfToken(req, res);
    return next();
  }

  const origin = req.get("origin");
  const allowedOrigins = new Set([
    env.CLIENT_URL,
    "http://localhost:3000",
    ...env.ALLOWED_ORIGINS.split(",").map((value) => value.trim()).filter(Boolean),
  ]);

  if (!origin || !allowedOrigins.has(origin)) {
    return next(new AppError("Invalid request origin", 403));
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE] as string | undefined;
  const headerToken = req.get("x-csrf-token");

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return next(new AppError("Invalid CSRF token", 403));
  }

  return next();
}
