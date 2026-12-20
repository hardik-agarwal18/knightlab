import type { Request, RequestHandler } from "express";
import { timingSafeEqual } from "crypto";
import mongoose from "mongoose";

/**
 * A deliberately small Prometheus exposition registry.
 *
 * KnightLab v0.1.0 does not need a local Prometheus process or a third-party
 * metrics dependency. Grafana Cloud's Metrics Endpoint integration scrapes
 * this endpoint using a bearer token and stores the samples in managed
 * Prometheus-compatible storage.
 */

type Labels = Record<string, string>;
type Sample = { labels: Labels; value: number };
type HistogramSample = {
    labels: Labels;
    count: number;
    sum: number;
    buckets: number[];
};

const HTTP_BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];
const ANALYSIS_BUCKETS = [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60];
const VITAL_BUCKETS = [50, 100, 200, 300, 500, 750, 1000, 1500, 2500, 4000, 6000];
const CLS_BUCKETS = [0.01, 0.025, 0.05, 0.1, 0.15, 0.25, 0.5, 0.75, 1, 2, 5];

const counters = new Map<string, Map<string, Sample>>();
const histograms = new Map<string, Map<string, HistogramSample>>();

function normalizeLabels(labels: Labels): Labels {
    return Object.fromEntries(Object.entries(labels).sort(([a], [b]) => a.localeCompare(b)));
}

function labelsKey(labels: Labels): string {
    return JSON.stringify(normalizeLabels(labels));
}

function incCounter(name: string, labels: Labels, amount = 1): void {
    let series = counters.get(name);
    if (!series) {
        series = new Map();
        counters.set(name, series);
    }

    const key = labelsKey(labels);
    const sample = series.get(key);
    if (sample) sample.value += amount;
    else series.set(key, { labels: normalizeLabels(labels), value: amount });
}

function observeHistogram(name: string, labels: Labels, value: number, buckets: number[]): void {
    if (!Number.isFinite(value) || value < 0) return;

    let series = histograms.get(name);
    if (!series) {
        series = new Map();
        histograms.set(name, series);
    }

    const key = labelsKey(labels);
    let sample = series.get(key);
    if (!sample) {
        sample = {
            labels: normalizeLabels(labels),
            count: 0,
            sum: 0,
            buckets: buckets.map(() => 0),
        };
        series.set(key, sample);
    }

    sample.count += 1;
    sample.sum += value;
    buckets.forEach((bound, index) => {
        if (value <= bound) sample!.buckets[index] += 1;
    });
}

function escapeLabel(value: string): string {
    return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/"/g, '\\"');
}

function formatLabels(labels: Labels, extra?: Record<string, string>): string {
    const values = { ...labels, ...extra };
    const entries = Object.entries(values);
    if (!entries.length) return "";
    return `{${entries.map(([key, value]) => `${key}="${escapeLabel(value)}"`).join(",")}}`;
}

function renderCounter(name: string, help: string): string[] {
    const lines = [`# HELP ${name} ${help}`, `# TYPE ${name} counter`];
    for (const sample of counters.get(name)?.values() || []) {
        lines.push(`${name}${formatLabels(sample.labels)} ${sample.value}`);
    }
    return lines;
}

function renderHistogram(
    name: string,
    help: string,
    bucketsForSample: number[] | ((labels: Labels) => number[]),
): string[] {
    const lines = [`# HELP ${name} ${help}`, `# TYPE ${name} histogram`];
    for (const sample of histograms.get(name)?.values() || []) {
        const buckets =
            typeof bucketsForSample === "function"
                ? bucketsForSample(sample.labels)
                : bucketsForSample;
        buckets.forEach((bound, index) => {
            lines.push(
                `${name}_bucket${formatLabels(sample.labels, { le: String(bound) })} ${sample.buckets[index]}`,
            );
        });
        lines.push(`${name}_bucket${formatLabels(sample.labels, { le: "+Inf" })} ${sample.count}`);
        lines.push(`${name}_sum${formatLabels(sample.labels)} ${sample.sum}`);
        lines.push(`${name}_count${formatLabels(sample.labels)} ${sample.count}`);
    }
    return lines;
}

function safeRouteLabel(req: Request): string {
    const routePath = req.route?.path;
    if (typeof routePath === "string") {
        const base = req.baseUrl || "";
        return `${base}${routePath}` || "/";
    }
    if (Array.isArray(routePath) && routePath.every(path => typeof path === "string")) {
        return `${req.baseUrl || ""}${routePath[0] || "/"}`;
    }
    return "unmatched";
}

export const httpMetricsMiddleware: RequestHandler = (req, res, next) => {
    const startedAt = process.hrtime.bigint();
    activeRequests += 1;
    let completed = false;

    const finish = () => {
        if (completed) return;
        completed = true;
        activeRequests = Math.max(0, activeRequests - 1);

        const durationSeconds = Number(process.hrtime.bigint() - startedAt) / 1e9;
        const labels = {
            method: req.method,
            route: safeRouteLabel(req),
            status: String(res.statusCode),
        };

        incCounter("knightlab_http_requests_total", labels);
        observeHistogram(
            "knightlab_http_request_duration_seconds",
            labels,
            durationSeconds,
            HTTP_BUCKETS,
        );
    };

    res.once("finish", finish);
    res.once("close", finish);
    next();
};

let activeRequests = 0;

export function recordAnalysisRun(
    outcome: "success" | "invalid" | "error",
    durationSeconds: number,
): void {
    incCounter("knightlab_analysis_runs_total", { outcome });
    observeHistogram(
        "knightlab_analysis_duration_seconds",
        { outcome },
        durationSeconds,
        ANALYSIS_BUCKETS,
    );
}

export function recordRoomEvent(
    event: "created" | "joined" | "move" | "resigned" | "reconnected",
): void {
    incCounter("knightlab_room_events_total", { event });
}

export function recordBrowserEvent(
    event: "page_view" | "js_error" | "unhandled_rejection" | "web_vital",
    page: "analysis" | "dashboard" | "archive" | "account" | "settings" | "content" | "other",
): void {
    incCounter("knightlab_browser_events_total", { event, page });
}

export function recordWebVital(
    metric: "LCP" | "CLS" | "INP" | "FCP" | "TTFB",
    page: "analysis" | "dashboard" | "archive" | "account" | "settings" | "content" | "other",
    value: number,
): void {
    observeHistogram(
        "knightlab_web_vital_value",
        { metric, page },
        value,
        metric === "CLS" ? CLS_BUCKETS : VITAL_BUCKETS,
    );
}

function renderMetrics(): string {
    const lines: string[] = [];

    lines.push(
        ...renderCounter(
            "knightlab_http_requests_total",
            "Total HTTP requests handled by the KnightLab API process.",
        ),
    );
    lines.push(
        ...renderHistogram(
            "knightlab_http_request_duration_seconds",
            "HTTP request duration in seconds.",
            HTTP_BUCKETS,
        ),
    );
    lines.push(
        ...renderCounter("knightlab_analysis_runs_total", "Game report analysis runs by outcome."),
    );
    lines.push(
        ...renderHistogram(
            "knightlab_analysis_duration_seconds",
            "Game report generation duration in seconds.",
            ANALYSIS_BUCKETS,
        ),
    );
    lines.push(
        ...renderCounter(
            "knightlab_room_events_total",
            "Successful online chess room operations by event type.",
        ),
    );
    lines.push(
        ...renderCounter(
            "knightlab_browser_events_total",
            "Anonymized browser events grouped by event and page category.",
        ),
    );
    lines.push(
        ...renderHistogram(
            "knightlab_web_vital_value",
            "Browser Web Vital values. LCP, INP, FCP and TTFB are milliseconds; CLS is a unitless score.",
            labels => (labels.metric === "CLS" ? CLS_BUCKETS : VITAL_BUCKETS),
        ),
    );

    const memory = process.memoryUsage();
    const cpu = process.cpuUsage();
    const databaseReady = mongoose.connection.readyState === 1 ? 1 : 0;
    lines.push(
        "# HELP knightlab_process_cpu_user_seconds_total CPU time spent in user code.",
        "# TYPE knightlab_process_cpu_user_seconds_total counter",
        `knightlab_process_cpu_user_seconds_total ${cpu.user / 1e6}`,
        "# HELP knightlab_process_cpu_system_seconds_total CPU time spent in system code.",
        "# TYPE knightlab_process_cpu_system_seconds_total counter",
        `knightlab_process_cpu_system_seconds_total ${cpu.system / 1e6}`,

        "# HELP knightlab_active_http_requests Current HTTP requests being processed.",
        "# TYPE knightlab_active_http_requests gauge",
        `knightlab_active_http_requests ${activeRequests}`,
        "# HELP knightlab_process_uptime_seconds Node.js process uptime in seconds.",
        "# TYPE knightlab_process_uptime_seconds gauge",
        `knightlab_process_uptime_seconds ${process.uptime()}`,
        "# HELP knightlab_process_resident_memory_bytes Process resident memory in bytes.",
        "# TYPE knightlab_process_resident_memory_bytes gauge",
        `knightlab_process_resident_memory_bytes ${memory.rss}`,
        "# HELP knightlab_process_heap_used_bytes Process heap used in bytes.",
        "# TYPE knightlab_process_heap_used_bytes gauge",
        `knightlab_process_heap_used_bytes ${memory.heapUsed}`,
        "# HELP knightlab_process_heap_total_bytes Process heap allocated in bytes.",
        "# TYPE knightlab_process_heap_total_bytes gauge",
        `knightlab_process_heap_total_bytes ${memory.heapTotal}`,
        "# HELP knightlab_mongodb_ready Whether the Mongoose connection is ready.",
        "# TYPE knightlab_mongodb_ready gauge",
        `knightlab_mongodb_ready ${databaseReady}`,
        "# HELP knightlab_build_info KnightLab build metadata.",
        "# TYPE knightlab_build_info gauge",
        `knightlab_build_info{version="0.1.0",node="${escapeLabel(process.version)}"} 1`,
    );

    return `${lines.join("\n")}\n`;
}

function tokensMatch(expected: string, received: string): boolean {
    const expectedBuffer = Buffer.from(expected);
    const receivedBuffer = Buffer.from(received);
    return (
        expectedBuffer.length === receivedBuffer.length &&
        timingSafeEqual(expectedBuffer, receivedBuffer)
    );
}

export const metricsHandler: RequestHandler = (req, res) => {
    const expected = process.env.METRICS_TOKEN;
    const authorization = req.get("authorization") || "";
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    const received = match?.[1] || "";

    if (!expected) {
        console.error("METRICS_TOKEN is not configured");
        return res.status(503).send("Metrics authentication is not configured");
    }

    // Grafana Cloud performs an unauthenticated initial request.
    // Its Metrics Endpoint integration expects a Basic challenge here,
    // even when the configured scrape credential is Bearer.
    if (!authorization && req.get("user-agent") === "grafanacloud") {
        res.setHeader("WWW-Authenticate", 'Basic realm="KnightLab Metrics"');
        return res.status(401).send("Authentication required");
    }

    // Reject missing or malformed Bearer credentials.
    if (!match) {
        return res.sendStatus(404);
    }

    // Verify the actual Bearer token.
    if (!tokensMatch(expected, received)) {
        return res.sendStatus(404);
    }

    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("Content-Type", "text/plain; version=0.0.4; charset=utf-8");

    return res.status(200).send(renderMetrics());
};

export const healthHandler: RequestHandler = (_req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({
        status: ready ? "ok" : "degraded",
        database: ready ? "connected" : "disconnected",
        version: "0.1.0",
    });
};
