import express, { Router } from "express";
import { z } from "zod";

import { recordBrowserEvent, recordWebVital } from "@/lib/observability/metrics";

const router = Router();

const pageSchema = z.enum([
    "analysis",
    "dashboard",
    "archive",
    "account",
    "settings",
    "content",
    "other",
]);
const eventSchema = z
    .object({
        event: z.enum(["page_view", "js_error", "unhandled_rejection", "web_vital"]),
        page: pageSchema,
        metric: z.enum(["LCP", "CLS", "INP", "FCP", "TTFB"]).optional(),
        value: z.number().finite().min(0).max(60_000).optional(),
    })
    .strict();

// A coarse process-wide cap prevents accidental telemetry loops from flooding
// the metrics registry. No IP addresses, user IDs, URLs, FENs or PGNs are stored.
let windowStartedAt = Date.now();
let acceptedEvents = 0;
const MAX_EVENTS_PER_MINUTE = 2_000;

router.post("/telemetry", express.json({ limit: "4kb" }), (req, res) => {
    const now = Date.now();
    if (now - windowStartedAt >= 60_000) {
        windowStartedAt = now;
        acceptedEvents = 0;
    }

    if (acceptedEvents >= MAX_EVENTS_PER_MINUTE) {
        return res.sendStatus(429);
    }

    const parsed = eventSchema.safeParse(req.body);
    if (!parsed.success) return res.sendStatus(400);
    acceptedEvents += 1;

    const { event, page, metric, value } = parsed.data;
    recordBrowserEvent(event, page);

    if (event === "web_vital" && metric && typeof value === "number") {
        recordWebVital(metric, page, value);
    }

    return res.sendStatus(204);
});

export default router;
