import express from "express";
import cluster from "cluster";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { toNodeHandler } from "better-auth/node";

import connectDatabase from "@/database/connect";
import hostnameWhitelist from "@/lib/security/whitelist";
import getAuth from "@/lib/auth";
import mainRouter from "./routes";
import { healthHandler, httpMetricsMiddleware, metricsHandler } from "@/lib/observability/metrics";

dotenv.config();

const port = Number.parseInt(process.env.PORT || "8080", 10);
const nodeEnv = process.env.NODE_ENV || "production";

// Small container instances should not fork one worker per host CPU. Render's
// default is intentionally one worker; larger deployments can opt in explicitly.
const workerCount = Math.max(1, Number.parseInt(process.env.WORKER_COUNT || "1", 10) || 1);

async function main() {
    if (cluster.isPrimary) {
        console.log("starting server...");
        for (let i = 0; i < workerCount; i++) cluster.fork();

        return;
    }

    await connectDatabase();

    const app = express();
    app.set("trust proxy", 1);

    // Render health checks and Grafana Cloud scraping must work independently
    // of the browser hostname allow-list. Metrics still require a bearer token.
    app.get("/healthz", healthHandler);
    app.get("/internal/metrics", metricsHandler);

    app.use(cookieParser());
    app.use(hostnameWhitelist);
    app.use(httpMetricsMiddleware);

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
