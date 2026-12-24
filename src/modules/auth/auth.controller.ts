import { Request, Response } from "express";
import { env } from "../../config/env.js";
import {
  OAUTH_NEXT_COOKIE,
  OAUTH_NONCE_COOKIE,
  OAUTH_STATE_COOKIE,
  OAUTH_VERIFIER_COOKIE,
  clearAuthCookie,
  clearCsrfCookie,
  clearOAuthCookies,
  setAuthCookie,
  setOAuthCookies,
} from "../../lib/cookies.js";
import { getSafeNextPath } from "../../lib/google.js";
import { issueCsrfToken } from "../../middleware/csrf.js";
import { AppError } from "../../middleware/errorHandler.js";
import {
  createGoogleAuthRequest,
  loginUser,
  loginWithGoogle,
  registerUser,
} from "./auth.service.js";

function dashboardPath(role: string) {
  if (role === "ADMIN") return "/admin";
  if (role === "OWNER") return "/owner";
  return "/dashboard";
}

export async function getCsrfToken(req: Request, res: Response) {
  const csrfToken = issueCsrfToken(req, res);
  res.json({ success: true, csrfToken });
}

export async function register(req: Request, res: Response) {
  const result = await registerUser(req.body);
  setAuthCookie(res, result.token);
  res.status(201).json({ success: true, user: result.user });
}

export async function login(req: Request, res: Response) {
  const result = await loginUser(req.body);
  setAuthCookie(res, result.token);
  res.json({ success: true, user: result.user });
}

export async function startGoogleLogin(req: Request, res: Response) {
  const nextPath = typeof req.query.next === "string" ? req.query.next : "";
  const googleRequest = createGoogleAuthRequest(nextPath);

  setOAuthCookies(res, googleRequest);
  res.redirect(googleRequest.url);
}

export async function googleCallback(req: Request, res: Response) {
  try {
    const result = await loginWithGoogle({
      code: typeof req.query.code === "string" ? req.query.code : undefined,
      state: typeof req.query.state === "string" ? req.query.state : undefined,
      storedState: req.cookies?.[OAUTH_STATE_COOKIE],
      storedNonce: req.cookies?.[OAUTH_NONCE_COOKIE],
      storedVerifier: req.cookies?.[OAUTH_VERIFIER_COOKIE],
    });

    const nextPath =
      getSafeNextPath(req.cookies?.[OAUTH_NEXT_COOKIE]) || dashboardPath(result.user.role);

    setAuthCookie(res, result.token);
    clearOAuthCookies(res);
    res.redirect(`${env.CLIENT_URL}${nextPath}`);
  } catch (error) {
    clearOAuthCookies(res);
    const message = error instanceof AppError ? error.message : "Google login failed";
    res.redirect(`${env.CLIENT_URL}/login?error=${encodeURIComponent(message)}`);
  }
}

export async function logout(_req: Request, res: Response) {
  clearAuthCookie(res);
  clearCsrfCookie(res);
  clearOAuthCookies(res);
  res.json({ success: true, message: "Logged out" });
}

export async function getMe(req: Request, res: Response) {
  res.json({ success: true, user: req.user });
}
