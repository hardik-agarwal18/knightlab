import express from "express";
import cluster from "cluster";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import { toNodeHandler } from "better-auth/node";

import connectDatabase from "@/database/connect";
import hostnameWhitelist from "@/lib/security/whitelist";
import getAuth from "@/lib/auth";
import seoRouter from "./routes/seo";
import mainRouter from "./routes";
import { healthHandler, httpMetricsMiddleware, metricsHandler } from "@/lib/observability/metrics";
import type { RequestHandler } from "express";

dotenv.config();

const port = Number.parseInt(process.env.PORT || "8080", 10);
const nodeEnv = process.env.NODE_ENV || "production";

// Small container instances should not fork one worker per host CPU. Render's
// default is intentionally one worker; larger deployments can opt in explicitly.
const workerCount = Math.max(1, Number.parseInt(process.env.WORKER_COUNT || "1", 10) || 1);

const requestLogger: RequestHandler = (req, res, next) => {
    const startedAt = process.hrtime.bigint();
    let logged = false;

    const logRequest = () => {
        if (logged) return;
        logged = true;

        const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;

        console.log(
            JSON.stringify({
                timestamp: new Date().toISOString(),
                level: "info",
                event: "http_request",
                method: req.method,
                path: req.path,
                status: res.statusCode,
                duration_ms: Number(durationMs.toFixed(2)),
            }),
        );
    };

    res.once("finish", logRequest);
    res.once("close", logRequest);

    next();
};

async function main() {
    if (cluster.isPrimary) {
        console.log("starting server...");
        for (let i = 0; i < workerCount; i++) cluster.fork();

        return;
    }

    await connectDatabase();

    const app = express();
    app.set("trust proxy", 1);

    // Log and measure every incoming request, including health checks,
    // metrics scrapes, rejected requests and unmatched routes.
    app.use(requestLogger);
    app.use(httpMetricsMiddleware);

    // Health and metrics endpoints
    app.get("/healthz", healthHandler);
    app.get("/internal/metrics", metricsHandler);

    app.use(cookieParser());
    app.use(hostnameWhitelist);

    // Account, admin, API and user-specific application responses must never
    // become search results. X-Robots-Tag also covers non-HTML responses.
    app.use((req, res, next) => {
        if (
            /^\/(?:signin|signup|auth|api|internal|archive|settings|dashboard|progress|play|online)(?:\/|$)/i.test(
                req.path,
            )
        ) {
            res.setHeader("X-Robots-Tag", "noindex, nofollow");
        }
        next();
    });

    // SEO endpoints must run before static middleware so the sitemap can be
    // generated from published news articles stored in MongoDB.
    app.use("/", seoRouter);

    // Static assets
    app.use("/", express.static("client/dist"), express.static("client/public"));

    // Normal endpoints
    app.all("/auth/account/*", toNodeHandler(getAuth()));
    app.use("/", mainRouter);

    // Start listening for requests
    app.listen(port, "0.0.0.0", () => {
        if (cluster.worker?.id != 1) return;

        console.log(
            `server running on port ${port} ` +
                `(${nodeEnv} mode, ${workerCount} worker` +
                (workerCount > 1 ? "s)" : ")"),
        );
    });
}

main();
