import { RequestHandler } from "express";
import { StatusCodes } from "http-status-codes";
import dotenv from "dotenv";

dotenv.config();

function escapeRegex(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const originHostname = (() => {
    try {
        return new URL(process.env.ORIGIN || "http://localhost:8080").hostname;
    } catch {
        return "localhost";
    }
})();

const allowedHostnames = (process.env.ALLOWED_HOSTNAMES || originHostname)
    .split(",")
    .map(hostname => hostname.trim().toLowerCase())
    .filter(Boolean);

const whitelistedHostnames = [
    ...allowedHostnames.map(hostname => new RegExp(
        `^(?:.+\\.)?${escapeRegex(hostname)}$`, "i"
    )),
    ...(process.env.NODE_ENV == "development" ? [/localhost/i, /127\.0\.0\.1/] : [])
];

const hostnameWhitelist: RequestHandler = (req, res, next) => {
    const hostWhitelisted = whitelistedHostnames.some(
        hostnameRegex => hostnameRegex.test(req.hostname)
    );

    if (!hostWhitelisted) {
        return res.sendStatus(StatusCodes.UNAUTHORIZED);
    }

    next();
};

export default hostnameWhitelist;