import { RequestHandler, CookieOptions } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { StatusCodes } from "http-status-codes";

import getAuth from "@/lib/auth";

/**
 * Use secure cookies in production (where the app is served over HTTPS), but
 * allow ordinary HTTP cookies for local Docker development. This is evaluated
 * when a request is handled so dotenv configuration has already been loaded.
 */
export function getSecureCookieOptions(): CookieOptions {
    return {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV !== "development",
    };
}

/**
 * @description Enforces that the user has a valid session. Adds
 * `req.session` and `req.user` upon successful authentication.
 */
export function accountAuthenticator(redirect = false): RequestHandler {
    return async (req, res, next) => {
        const ticket = await getAuth().api.getSession({
            headers: fromNodeHeaders(req.headers),
        });

        if (!ticket)
            return redirect ? res.redirect("/signin") : res.sendStatus(StatusCodes.UNAUTHORIZED);

        req.session = ticket.session;
        req.user = ticket.user;

        next();
    };
}
