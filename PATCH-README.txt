KnightLab v0.1.0 deployment compatibility patch

APPLY
1. Stop the local containers: docker compose down
2. Extract this ZIP into the root of your existing KnightLab repository (the folder containing package.json), preserving paths and allowing file replacement.
3. Review .env.example and do not overwrite your real .env file.
4. Rebuild the local Docker app:
     docker compose build --no-cache app
     docker compose up -d
     docker compose logs -f app

DEPLOYMENT TARGET
- Vercel: static Webpack output, assets and frontend insights.
- Render: Dockerized Express/API/Auth/page-shell backend.
- MongoDB Atlas M0: persistence.
- Grafana Cloud Free: managed Prometheus-compatible metrics ingestion and Grafana dashboards.

No secrets are included. Configure DATABASE_URI, ORIGIN, ALLOWED_HOSTNAMES, AUTH_SECRET and METRICS_TOKEN in Render. The Render Blueprint generates AUTH_SECRET and METRICS_TOKEN; supply the Atlas URI and Vercel production origin.

Vercel's vercel.json currently rewrites to https://knightlab-api.onrender.com. Update the destination host if Render assigns a different service URL.

VALIDATION
The patch was checked for JSON/YAML validity, Vercel rewrite configuration, dashboard JSON structure, HTML telemetry inclusion, JavaScript syntax and TypeScript transpile syntax. The Prometheus exporter was smoke-tested with a bearer token.
A full npm ci / TypeScript build / Docker image build and live cloud deployment were not completed in this environment. Run the Docker commands above in your development environment before deploying.
