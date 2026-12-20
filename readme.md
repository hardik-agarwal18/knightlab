# KnightLab

**Version: 0.1.0**

**A chess workspace for analysis, tactical training, opening study and over-the-board play.**

KnightLab is an independent product-oriented fork inspired by the open-source [WintrChess](https://github.com/WintrCat/wintrchess) project. It retains the upstream project's useful chess-analysis foundation and builds a more cohesive workspace around it.

> This repository is based on WintrChess. The upstream license and attribution are retained in [`LICENSE`](./LICENSE). KnightLab-specific additions are documented below.

## Product areas

### Analysis studio

The original analysis workflow remains the centre of the product: import PGN/FEN or supported online games, step through a game tree, inspect Stockfish engine lines, see move classifications, review evaluation graphs and generate game reports. The analysis page now has a dedicated workspace header and direct links to training and opening study. FEN positions from the opening explorer load directly into the analysis board.

### Workspace dashboard

A dedicated dashboard provides a central starting point for analysis, training, opening exploration and local play. Its counters are based on real locally recorded training attempts; it does not invent rating or game statistics.

### Tactical training

The training area includes a small bundled set of interactive positions, legal move validation, feedback, hints, explanations and next/reset controls. Attempts are stored in browser `localStorage` and feed the local progress view. This is an initial training module, not a large curated puzzle service or a personalized adaptive trainer.

### Opening explorer

The explorer searches the opening-position index already bundled with the shared package. A selected position can be previewed, its FEN copied, or sent directly to the analysis studio. The bundled data is a named-position index, not a live opening database with win rates or player-popularity statistics.

### Progress and insights

The progress view reports puzzle attempts, correct solutions, accuracy, practice days and a seven-day activity chart from locally stored practice data. For signed-in users it also shows the saved KnightLab game archive and the white/black/draw result summary. It does not connect to Lichess or Chess.com rating history or calculate an Elo rating.

### Local and online play

The local play area supports legal two-player pass-and-play on one device, with move history, undo, board flip, simple clocks and time controls. The online area adds invite-only remote rooms for two players: the server validates legal moves, protects each player's seat with a hashed bearer token, and synchronizes the board through short polling. Rooms expire after 24 hours. Online rooms are untimed and do not include public matchmaking, chat, tournaments or account-linked identities.

## Technology

- **Client:** React 18, TypeScript, React Router, Zustand, TanStack Query, `react-chessboard`, `chess.js`, Recharts and Webpack.
- **Server:** Node.js, Express, TypeScript, MongoDB/Mongoose and Better Auth.
- **Shared:** common chess types, state-tree logic, report/classification logic and bundled opening resources.
- **Engine:** existing Stockfish 17 WebAssembly assets and analysis integration.

The project is a three-workspace monorepo: `client`, `server` and `shared`. The initial deployment target is Vercel (static client) + Render (Express API) + MongoDB Atlas M0 + Grafana Cloud Free (managed Prometheus-compatible metrics).

## Run locally

### Requirements

- Node.js 22 or later
- npm
- MongoDB (local or hosted)

### Install

```bash
npm ci
```

Copy `.env.example` to `.env` in the repository root and configure `ORIGIN`, `AUTH_SECRET` and `DATABASE_URI` for your environment. For production, set `ALLOWED_HOSTNAMES` to your deployed domain. See [`docs/hosting.md`](./docs/hosting.md) for all upstream environment variables and deployment details.

For a local development deployment, use values along these lines:

```dotenv
NODE_ENV=development
PORT=8080
ORIGIN=http://localhost:8080
DATABASE_URI=mongodb://127.0.0.1:27017/knightlab
AUTH_SECRET=replace-this-with-a-long-random-secret
```

Build and start:

```bash
npm run build && npm start
```

Start the server only after the build succeeds. The server build also runs `tsc-alias` after TypeScript compilation; if TypeScript fails, the alias-rewrite step does not run. The server TypeScript configuration now prevents emitting JavaScript on type errors. If you previously ran a failed build, delete `server/dist` once before rebuilding to remove stale output.

The app defaults to `http://localhost:8080`.

## Main routes

| Route        | Purpose                                 |
| ------------ | --------------------------------------- |
| `/dashboard` | KnightLab workspace and recent practice |
| `/analysis`  | Game analysis and Stockfish workspace   |
| `/training`  | Interactive tactical exercises          |
| `/openings`  | Searchable opening-position index       |
| `/progress`  | Local practice and saved-game insights  |
| `/play`      | Local two-player chess                  |
| `/online`    | Invite-only remote two-player room      |
| `/archive`   | Saved analysis games (account required) |
| `/settings`  | Board, account and application settings |

## Data and product boundaries

- Training attempts are stored in browser `localStorage` under `knightlab.localStats.v1`. Board palette choices update the existing application settings store, so the same colours are shared with the analysis board and Settings page.
- Opening positions are read from `shared/src/resources/openings.json`.
- Online rooms are invite-only, untimed and use polling (approximately every 2.2 seconds), not WebSockets. Anyone with the invite URL can claim the open Black seat; share it privately. The room's player token stays in the browser tab's `sessionStorage`, so keep the tab open and retain the same browser session. Rooms expire after 24 hours. This is not public matchmaking and does not provide chat, tournaments, account identities or server-enforced clocks.
- Online room state is stored in MongoDB. The API validates legal moves with `chess.js` and uses optimistic document concurrency to reject conflicting updates, but the room service has not been load-tested or independently security-audited.
- Progress is not synchronized across browsers or devices and is not an official rating record.
- OAuth, email delivery, support email, MongoDB, CAPTCHA and production hosting integrations still require the appropriate environment configuration.
- Browser telemetry sends anonymized page-view, JavaScript-error and Web Vital measurements to `/api/telemetry`; it does not send account IDs, raw URLs, FENs or PGNs. Vercel Web Analytics and Speed Insights load on deployed Vercel pages when enabled in the Vercel project settings. The legacy Google Analytics measurement ID remains optional and is not required for the v0.1.0 dashboards. The source distribution does not bundle an advertising publisher account or third-party ad placements.

## Documentation

- [Product guide](./docs/product-guide.md)
- [Architecture notes](./docs/architecture.md)
- [Manual smoke-test checklist](./docs/smoke-test.md)
- [Hosting locally](./docs/hosting.md)
- [v0.1.0 production deployment](./docs/deployment-v0.1.0.md)
- [Changelog](./CHANGELOG.md)
- [Contributing](./docs/contributing.md)

## Credits

KnightLab builds on the open-source work in [WintrCat/wintrchess](https://github.com/WintrCat/wintrchess). Please review the retained license and upstream project history when redistributing or contributing changes.
