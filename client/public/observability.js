/* KnightLab v0.1 browser telemetry: anonymized, same-origin and low-volume. */
(function () {
    "use strict";

    if (window.__knightlabTelemetryLoaded) return;
    window.__knightlabTelemetryLoaded = true;

    var path = window.location.pathname;
    var page =
        path === "/analysis"
            ? "analysis"
            : ["/dashboard", "/training", "/openings", "/progress", "/play", "/online"].indexOf(
                    path,
                ) >= 0
              ? "dashboard"
              : path === "/archive"
                ? "archive"
                : path === "/settings"
                  ? "settings"
                  : ["/signin", "/signup", "/auth/reset-password"].indexOf(path) >= 0
                    ? "account"
                    : ["/help", "/terms", "/privacy"].indexOf(path) >= 0
                      ? "content"
                      : "other";

    function send(event, extra) {
        var payload = Object.assign({ event: event, page: page }, extra || {});
        var body;
        try {
            body = new Blob([JSON.stringify(payload)], { type: "application/json" });
            if (navigator.sendBeacon && navigator.sendBeacon("/api/telemetry", body)) return;
        } catch (_) {
            // Keep telemetry non-blocking; the application must work if it is unavailable.
        }

        if (typeof fetch === "function") {
            fetch("/api/telemetry", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
                credentials: "same-origin",
                keepalive: true,
            }).catch(function () {});
        }
    }

    send("page_view");

    window.addEventListener("error", function () {
        // Deliberately omit message, filename and stack: they can contain user data.
        send("js_error");
    });

    window.addEventListener("unhandledrejection", function () {
        send("unhandled_rejection");
    });

    var reported = Object.create(null);
    var vitalValues = { LCP: 0, CLS: 0, INP: 0 };
    var clsSessionStart = 0;
    var clsLastShift = 0;
    var clsSessionValue = 0;

    function reportVital(metric, value) {
        if (!Number.isFinite(value) || value < 0 || reported[metric]) return;
        reported[metric] = true;
        send("web_vital", { metric: metric, value: Math.round(value * 100) / 100 });
    }

    function observe(type, callback, options) {
        try {
            var observer = new PerformanceObserver(function (list) {
                callback(list.getEntries());
            });
            observer.observe(Object.assign({ type: type, buffered: true }, options || {}));
            return observer;
        } catch (_) {
            return null;
        }
    }

    observe("largest-contentful-paint", function (entries) {
        var last = entries[entries.length - 1];
        if (last) vitalValues.LCP = last.startTime;
    });

    observe("layout-shift", function (entries) {
        entries.forEach(function (entry) {
            if (entry.hadRecentInput) return;

            // Approximate the Core Web Vitals CLS session-window rule:
            // shifts belong together when less than 1s apart, with a 5s cap.
            if (
                !clsSessionStart ||
                entry.startTime - clsLastShift > 1000 ||
                entry.startTime - clsSessionStart > 5000
            ) {
                clsSessionStart = entry.startTime;
                clsSessionValue = 0;
            }

            clsSessionValue += entry.value;
            clsLastShift = entry.startTime;
            vitalValues.CLS = Math.max(vitalValues.CLS, clsSessionValue);
        });
    });

    observe(
        "event",
        function (entries) {
            entries.forEach(function (entry) {
                if (entry.interactionId && entry.duration > vitalValues.INP) {
                    vitalValues.INP = entry.duration;
                }
            });
        },
        { durationThreshold: 40 },
    );

    observe("paint", function (entries) {
        entries.forEach(function (entry) {
            if (entry.name === "first-contentful-paint") reportVital("FCP", entry.startTime);
        });
    });

    try {
        var navigation = performance.getEntriesByType("navigation")[0];
        if (navigation) reportVital("TTFB", navigation.responseStart);
    } catch (_) {}

    function flush() {
        reportVital("LCP", vitalValues.LCP);
        reportVital("CLS", vitalValues.CLS);
        reportVital("INP", vitalValues.INP);
    }

    document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "hidden") flush();
    });
    window.addEventListener("pagehide", flush);
})();
