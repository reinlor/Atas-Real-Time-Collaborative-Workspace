import type { CookieOptions, Response } from "express";

export const AUTH_COOKIE_NAME = "token";
export const AUTH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
export const GOOGLE_AUTH_COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
type AuthCookieOptions = CookieOptions & { partitioned?: boolean };

export function getBaseAuthCookieOptions(): AuthCookieOptions {
    const isProduction = process.env.NODE_ENV === "production";
    return {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? "none" : "lax",
        path: "/",
        ...(isProduction ? { partitioned: true } : {}),
    };
}

export function getAuthCookieOptions(maxAge = AUTH_COOKIE_MAX_AGE): AuthCookieOptions {
    return { ...getBaseAuthCookieOptions(), maxAge };
}

export function setAuthCookie(res: Response, token: string, maxAge = AUTH_COOKIE_MAX_AGE): void {
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(maxAge));
}

export function clearAuthCookie(res: Response): void {
    res.clearCookie(AUTH_COOKIE_NAME, getBaseAuthCookieOptions());
}
