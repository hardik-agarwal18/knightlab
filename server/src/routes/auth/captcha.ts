import { Router } from "express";
import { StatusCodes } from "http-status-codes";
import { createChallenge } from "altcha-lib";

const router = Router();

router.get("/captcha", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");

    if (!process.env.AUTH_SECRET) {
        console.error("[CAPTCHA] AUTH_SECRET is not configured.");
        return res.sendStatus(StatusCodes.INTERNAL_SERVER_ERROR);
    }

    try {
        const challenge = await createChallenge({
            hmacKey: process.env.AUTH_SECRET,
            maxNumber: 100_000,
        });

        return res.json(challenge);
    } catch (error) {
        console.error("[CAPTCHA] Failed to create challenge:", error);
        return res.sendStatus(StatusCodes.INTERNAL_SERVER_ERROR);
    }
});

export default router;
