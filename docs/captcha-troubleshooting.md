# Analysis CAPTCHA troubleshooting

KnightLab uses ALTCHA proof-of-work to authorize analysis API sessions. The challenge is fetched from `GET /auth/captcha`, solved by the browser, and submitted to `POST /auth/analysis-session`. The server stores an analysis session and sets an HttpOnly cookie used by `/api/analysis/*`.

## Local Docker development

- Open the app through `http://localhost:8080`. Web Crypto is available on localhost even without HTTPS.
- Keep `NODE_ENV=development` in `.env` for local HTTP use. Analysis-session and internal-login cookies are `Secure` only outside development; browsers otherwise may reject them when the app is accessed over plain HTTP or a LAN IP.
- Set a stable `AUTH_SECRET` in `.env`. Do not rotate it while a challenge is in flight.
- Rebuild after source changes:

    ```bash
    docker-compose build --no-cache app
    docker-compose up -d app
    docker-compose logs -f app
    ```

## Browser diagnostics

Open DevTools → Network and check:

1. `GET /auth/captcha` returns `200` and JSON containing `challenge`, `salt`, `algorithm`, `signature`, and `maxnumber`.
2. `POST /auth/analysis-session` returns `200` with a non-empty plain-text session token and sets the `analysisSessionToken` HttpOnly cookie.
3. The next request to `/api/analysis/analyse` includes that cookie and does not return `401`.

The browser console logs a `[KnightLab] Analysis CAPTCHA failed` diagnostic when challenge loading, proof-of-work solving, or session verification fails. The UI now exits the solving state with an error instead of waiting indefinitely. A non-local HTTP origin must use HTTPS because browser Web Crypto is not available on insecure origins.

## Production

Set `NODE_ENV=production`, use HTTPS, and set a stable, high-entropy `AUTH_SECRET`. Do not disable the CAPTCHA verification or remove the API session middleware in production.
