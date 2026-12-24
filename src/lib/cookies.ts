import { CookieOptions, Response } from "express";
import { isProduction } from "../config/env.js";

export const AUTH_COOKIE = "turfbook_token";
export const CSRF_COOKIE = "turfbook_csrf";
export const OAUTH_STATE_COOKIE = "turfbook_oauth_state";
export const OAUTH_NONCE_COOKIE = "turfbook_oauth_nonce";
export const OAUTH_VERIFIER_COOKIE = "turfbook_oauth_verifier";
export const OAUTH_NEXT_COOKIE = "turfbook_oauth_next";

const WEEK_IN_MS = 7 * 24 * 60 * 60 * 1000;
const OAUTH_MAX_AGE_MS = 10 * 60 * 1000;

function baseCookieOptions(): CookieOptions {
  return {
    secure: isProduction,
    sameSite: "lax",
    path: "/",
  };
}

export function setAuthCookie(res: Response, token: string) {
  res.cookie(AUTH_COOKIE, token, {
    ...baseCookieOptions(),
    httpOnly: true,
    maxAge: WEEK_IN_MS,
  });
}

export function clearAuthCookie(res: Response) {
  res.clearCookie(AUTH_COOKIE, {
    ...baseCookieOptions(),
    httpOnly: true,
  });
}

export function setCsrfCookie(res: Response, token: string) {
  res.cookie(CSRF_COOKIE, token, {
    ...baseCookieOptions(),
    httpOnly: false,
    maxAge: WEEK_IN_MS,
  });
}

export function setOAuthCookies(
  res: Response,
  values: { state: string; nonce: string; verifier: string; nextPath: string }
) {
  const options: CookieOptions = {
    ...baseCookieOptions(),
    httpOnly: true,
    maxAge: OAUTH_MAX_AGE_MS,
  };

  res.cookie(OAUTH_STATE_COOKIE, values.state, options);
  res.cookie(OAUTH_NONCE_COOKIE, values.nonce, options);
  res.cookie(OAUTH_VERIFIER_COOKIE, values.verifier, options);
  res.cookie(OAUTH_NEXT_COOKIE, values.nextPath, options);
}

export function clearOAuthCookies(res: Response) {
  const options: CookieOptions = {
    ...baseCookieOptions(),
    httpOnly: true,
  };

  res.clearCookie(OAUTH_STATE_COOKIE, options);
  res.clearCookie(OAUTH_NONCE_COOKIE, options);
  res.clearCookie(OAUTH_VERIFIER_COOKIE, options);
  res.clearCookie(OAUTH_NEXT_COOKIE, options);
}

export function clearCsrfCookie(res: Response) {
  res.clearCookie(CSRF_COOKIE, {
    ...baseCookieOptions(),
    httpOnly: false,
  });
}
