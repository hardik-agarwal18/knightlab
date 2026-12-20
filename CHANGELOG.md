# Changelog

## 0.1.0 - Initial public release baseline

- Retain the React + Webpack multi-entry application and Express backend.
- Separate static frontend delivery to Vercel from persistent API/auth/game services on Render.
- Add Render Blueprint configuration and Vercel rewrites/build output preparation.
- Add health checks and token-protected Prometheus exposition metrics.
- Add bounded backend metrics for HTTP traffic, analysis reports, online rooms, process health and MongoDB readiness.
- Add anonymized browser telemetry for page views, JS errors and Web Vitals.
- Add Grafana Cloud managed Prometheus setup and importable dashboard.
- Document MongoDB Atlas M0, production auth origins, secrets and deployment verification.
