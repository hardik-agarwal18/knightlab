# Architecture notes

## Monorepo structure

- `client/` — React/TypeScript applications bundled by Webpack into separate page bundles.
- `server/` — Express routes, authentication, MongoDB models and static app-page delivery.
- `shared/` — chess domain types, state-tree helpers, report/classification logic and opening resources.

## KnightLab hub application

The workspace pages are implemented in `client/src/apps/features/hub/` and share a single `hub` Webpack entry. The Express feature router serves `client/public/apps/features/hub.html` for `/dashboard`, `/training`, `/openings`, `/progress`, `/play` and `/online`; React Router selects the view within that page.

The global navigation is shared through `PageWrapper` and `NavigationBar`. The pre-existing `/analysis` and `/archive` apps remain separate bundles.

## Chess logic

`chess.js` is used for legal move validation in tactical training, local two-player play and the online room API. The analysis application continues to use the existing shared state-tree parser, `AnalysedGame` model and Stockfish engine integration.

The opening explorer reads `shared/src/resources/openings.json` and sends selected positions to `/analysis?fen=...`. `useGameLoader` parses that FEN into the same shared state-tree path used by the analysis experience.

## Progress data

Training attempts are stored in the browser under `knightlab.localStats.v1`. The schema is intentionally small: ISO timestamp, correctness and puzzle ID. `useLocalStats` tolerates missing or malformed local storage and keeps the newest 300 attempts. This data is not sent to Express or MongoDB. Cross-device training sync would require an authenticated API contract and a corresponding server-side user model.

For signed-in users, the Progress page also calls the existing authenticated archive endpoint (`GET /api/analysis/archive`). It aggregates the saved game metadata returned by that endpoint into White wins, Black wins, draws and recent-game links. It does not infer the user's playing colour from unrelated player usernames, and it does not calculate rating history.

## Invite-only online rooms

`server/src/routes/api/rooms/` exposes `POST /api/rooms`, `POST /api/rooms/:id/join`, `GET /api/rooms/:id`, `POST /api/rooms/:id/moves` and `POST /api/rooms/:id/resign`. The `ChessRoom` Mongoose model stores room FEN, move history, display names, seat-token hashes, an invitation-code hash, status and expiry. Invitation codes and player tokens are generated from cryptographically secure random bytes; only hashes are stored. A player proves seat ownership through the `X-Chess-Room-Token` header. The server checks whose turn it is and applies moves through `chess.js` before persisting the new FEN. MongoDB TTL removes expired room documents, and optimistic concurrency rejects stale writes.

The React page polls room state every 2.2 seconds. This keeps the deployment dependency-light but is not a substitute for WebSockets/presence at scale. Online rooms have no clocks, account binding, chat, spectators, matchmaking or tournament layer. The invite URL is a bearer invite, and the player token currently lives in `sessionStorage` for that tab session.

## Deployment notes

The new hub page uses the existing static HTML + Webpack bundle pattern. No new server package or third-party dependency is required. Existing MongoDB, auth, CAPTCHA and email configuration remains necessary for the upstream account/archive features, but local training, opening browsing and local play can be used independently once the app is served.
