import { CookieOptions, Response } from "express";
import env from "../config/env";
import { signToken } from "./jwt";

export const SESSION_COOKIE = "saveup_session";

const ONE_HOUR = 60 * 60 * 1000; // mesma validade do JWT

// httpOnly esconde o token do JavaScript da página; sameSite impede que outros sites o usem.
export const cookieOptions: CookieOptions = {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
};

export function startSession(res: Response, userId: string) {
    const token = signToken({ sub: userId });
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: ONE_HOUR });
    return token;
}

export function endSession(res: Response) {
    res.clearCookie(SESSION_COOKIE, cookieOptions);
}
