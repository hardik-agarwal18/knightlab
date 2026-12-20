# 🏗️ Hosting KnightLab locally

> This is a guide on how to get KnightLab running on your local machine.

## Prerequisites

- Git
- Node.js 22 or later
- MongoDB
- Docker, if you want to host with that

## Setup

### Clone the repository

```sh
# Clone your KnightLab repository checkout
git clone <your-knightlab-repository-url>
cd knightlab
cp .env.example .env
```

### Set environment variables

These are the environment variables that you can set when hosting KnightLab:

```toml
NODE_ENV="production"
```

The environment that the app is running in. Can be one of two values: `production` (default) and `development`. Requests are accepted only from hostnames listed in `ALLOWED_HOSTNAMES`. When it is unset, the host guard derives the allowed hostname from `ORIGIN`.

```toml
PORT=8080
```

The port that the backend server listens on. Defaults to `8080`.

```toml
WORKER_COUNT=1
```

The number of Node.js cluster workers. Defaults to `1`, which is appropriate for small containers and Render's starter instances. Increase it only after measuring CPU and memory usage on a larger instance.

```toml
ORIGIN="http://localhost:8080"
```

> Required

The origin - URLs in emails are constructed using this, and the authentication uses it as a base URL.
For example, `http://localhost:8080` or `https://chess.example.com`.

```toml
DATABASE_URI="mongodb://" # ...
```

A connection string for a MongoDB database. Collections, indexes etc. will be created when the app runs. For local development, use `mongodb://127.0.0.1:27017/knightlab`. In Docker Compose, the app uses `DOCKER_DATABASE_URI` to reach the `database` service. The example file defaults this to `mongodb://database:27017/knightlab`.

```toml
ANALYSIS_SESSION_ACTIONS=80
```

The number of actions that a user can take during an analysis session, before they have to solve a CAPTCHA again. Each request to the server using the analysis session to authorize oneself uses an action; this may be analysing a game or a single move added to the board. Defaults to `80`.

```toml
MAXIMUM_ARCHIVE_SIZE=50
```

The maximum number of games that the server will allow users to keep in their game archive. Defaults to `50`.

```toml
INTERNAL_PASSWORD="replace-with-a-long-random-admin-password"
```

The password for the internal dashboard, where administrators can change the announcement banner and author news posts.

```toml
AUTH_SECRET="replace-with-a-long-random-secret"
```

> Required

A random string used for authentication i.e hashing passwords, signing JWTs etc. Make sure it has a good amount of entropy.

```toml
GOOGLE_OAUTH_CLIENT_ID="12345678901234567890"
GOOGLE_OAUTH_CLIENT_SECRET="12345678901234567890"
```

Your Google OAuth client ID and secret, if you would like to enable Google sign-in.

```toml
ANALYTICS_MEASUREMENT_ID="your-analytics-measurement-id"
```

A Google Analytics Measurement ID, if you would like to enable analytics. Analytics is not loaded unless this value is configured. The operator is responsible for providing any required notice and consent for their deployment.

```toml
SUPPORT_EMAIL="support@yourdomain.example"
```

Optional support address shown on the Help Center page.

```toml
EMAIL_ACCOUNT="contact@yourdomain.example"
AUTOMATED_EMAIL_ADDRESS="no-reply@yourdomain.example"
AUTOMATED_EMAIL_KEY="aaaa bbbb cccc dddd"
```

The email address that should be listed as the contact for the website. The automated email address is the address that sends automated correspondence like email verification and password resets. To login to the account, use the automated email key, which is the password to the account / Google Workspace app password.

## Deploy manually

### Install dependencies

```sh
npm ci
```

### Build the app

```sh
npm run build
```

**Do not start the server when the build fails.** The server build runs `tsc` followed by `tsc-alias`; the second step rewrites TypeScript `@/…` path aliases in the emitted JavaScript. If `tsc` reports errors, that rewrite step is skipped. `server/tsconfig.json` now sets `noEmitOnError` so a failed type-check does not create partially compiled JavaScript. If you previously ran a failed build, delete the old `server/dist` directory once before rebuilding so stale output cannot be started accidentally. Only run `npm start` after the full build succeeds.

You can also compile individual workspaces if you want with the `-w` flag:

```sh
npm run build -w client
npm run build -w server
npm run build -w shared
```

### Start the server

```sh
npm start
```

Run this only after `npm run build` has completed successfully. In a shell script, use `npm run build && npm start` so the server is not started after a failed build.

The server will begin listening on the port that you defined in the environment variables, or `8080` if you have not defined one.
Make sure you have your database running.

## Deploy with Docker

You might find it easier to run KnightLab in a Docker container. The database will be created for you so you will not have to
specify a database URI.

### Build and start

Ensure you have copied `.env.example` to `.env` and reviewed the values first. Compose uses that file for the server configuration; the container database address is provided by `DOCKER_DATABASE_URI`.

```sh
docker compose up --build
```

## KnightLab workspace routes

After the build completes, the workspace is available at `/dashboard`. The same frontend bundle serves `/training`, `/openings`, `/progress`, `/play` and `/online`. The original `/analysis`, `/archive`, account, settings and news routes remain part of the application.

For a local setup, use `NODE_ENV=development`, `ORIGIN=http://localhost:8080`, a local `DATABASE_URI`, and a strong random `AUTH_SECRET`. Production authentication, email and OAuth features require their own credentials.

Training results are browser-local (`localStorage`); they are not written to MongoDB. Local play is pass-and-play. Invite-only online rooms use the MongoDB `chessRooms` collection and the `/api/rooms` endpoints; ensure MongoDB is reachable before enabling the online page. Rooms expire after 24 hours. The invite link is a bearer invitation, and online play is untimed with no matchmaking, chat or account linkage. The second player chooses a display name before claiming the open seat. Use HTTPS in production and share invite links only with the intended opponent.

```dotenv
ALLOWED_HOSTNAMES=chess.example.com,www.chess.example.com
```

A comma-separated list of production hostnames accepted by the Express host guard. When unset, the allow-list derives from the hostname in `ORIGIN`. Development mode also allows localhost and 127.0.0.1. Configure this value if you serve KnightLab from more than one hostname.
