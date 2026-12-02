# Reliable Webhook Delivery & Automation Platform — Backend

Backend API and asynchronous delivery worker for the webhook platform, built with **Express 5**, **TypeScript**, **Prisma 6**, and **PostgreSQL**.

## Features

- **User Authentication (`JWT` + `argon2id`)**: Timing-safe login, HS256-pinned JWT access tokens, fresh per-request DB user status/role checks, and rate-limited auth endpoints.
- **Multi-Project Tenancy**: Ownership-scoped projects (`404` for foreign/deleted resources) with atomic soft-delete cascades (revokes API keys, deactivates endpoints, cancels pending deliveries).
- **Scoped Project API Keys**: `whk_<prefix>_<secret>` keys stored as SHA-256 hashes, O(1) prefix lookup, throttled `lastUsedAt` tracking, and idempotent revocation.
- **SSRF-Protected Endpoints & Encrypted Secrets**: HTTPS-only destination validation (blocks localhost, private/link-local/RFC1918/CGNAT ranges via `ipaddr.js`, and pins resolved TCP addresses via `undici`), AES-256-GCM encrypted `whsec_` signing secrets, and configurable `timeoutMs` (`1000–30000`) and `maxAttempts` (`1–20`).
- **Event Types & Subscriptions**: Dotted event type registry (`^[a-z0-9][a-z0-9_-]*(\.[a-z0-9][a-z0-9_-]*)*$`) and per-endpoint event subscriptions.
- **Idempotent Event Ingestion**: `POST /api/v1/events` validates `Idempotency-Key` + canonical JSON payload hashes and fans out pending deliveries atomically in one transaction.
- **PostgreSQL-Backed Worker & Retry Engine**: `SELECT ... FOR UPDATE SKIP LOCKED` claiming, lease expiration + fencing tokens (`claimToken`), bounded exponential backoff with ±20% jitter, and manual retry (`POST .../deliveries/:deliveryId/retry`).
- **Serverless Ready**: Designed for both persistent Node servers and Vercel Functions (`api/index.ts` and `api/worker-tick.ts`). See [DEPLOYMENT.md](./DEPLOYMENT.md).

---

## Tech Stack

- **Runtime**: Node.js `>= 20` (ESM)
- **Framework**: Express `5.1`
- **Database & ORM**: PostgreSQL + Prisma `6.16`
- **Validation**: Zod `4.0` (`.strict()` schemas)
- **Security & HTTP**: `argon2`, `jsonwebtoken`, `cors`, `express-rate-limit`, `undici`, `ipaddr.js`
- **Logging & Testing**: `pino` / `pino-http`, `vitest`, `supertest`

---

## Prerequisites

- **Node.js** `>= 20`
- **PostgreSQL** database (pooled `DATABASE_URL` + direct `DIRECT_URL`, e.g. Neon)

---

## Local Setup

1. **Install dependencies** (also runs `prisma generate` via `postinstall`):

   ```bash
   npm install
   ```

2. **Configure environment variables**:

   Copy `.env.example` to `.env` and fill in your database URLs and secrets:

   ```bash
   cp .env.example .env
   ```

   Generate strong random values for the required secrets:

   ```bash
   # JWT_SECRET & WORKER_TRIGGER_SECRET (>= 32 chars)
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

   # SECRET_ENCRYPTION_KEY (exactly 64 hex chars = 32 bytes for AES-256-GCM)
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. **Apply database migrations** (always use Prisma Migrate — `prisma db push` is disabled by design due to SQL-only `CHECK` constraints and partial indexes):

   ```bash
   npm run prisma:migrate:deploy
   ```

4. **Start the development server**:

   ```bash
   npm run dev
   ```

   By default, the API listens on `http://localhost:4000` (configured by `PORT` in `.env`).

---

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start Express API in watch mode (`tsx watch src/server.ts`) |
| `npm run build` | Compile TypeScript to `dist/` (`tsc -p tsconfig.json`) |
| `npm start` | Run compiled server (`node dist/server.js`) |
| `npm run typecheck` | Type-check without emitting (`tsc --noEmit`) |
| `npm test` | Run test suite (`vitest run`) |
| `npm run worker:tick:dev` | Run a single worker delivery tick in dev (`tsx src/run-worker-tick.ts`) |
| `npm run worker:tick` | Run a single worker delivery tick from `dist/` |
| `npm run prisma:validate` | Validate `prisma/schema.prisma` |
| `npm run prisma:generate` | Regenerate Prisma Client |
| `npm run prisma:migrate:dev` | Create and apply a migration locally |
| `npm run prisma:migrate:deploy` | Apply pending migrations in production/CI |
| `npm run prisma:studio` | Open Prisma Studio |

---

## Environment Variables

Validated once at startup in `src/config/env.ts` (the process refuses to boot on invalid config):

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | — | Pooled PostgreSQL connection string (runtime) |
| `DIRECT_URL` | Migrations | — | Direct PostgreSQL connection string (`prisma migrate` only) |
| `JWT_SECRET` | Yes | — | HS256 JWT signing secret (`>= 32` chars) |
| `SECRET_ENCRYPTION_KEY` | Yes | — | 64-char hex AES-256-GCM key for endpoint signing secrets |
| `WORKER_TRIGGER_SECRET` | Yes | — | Shared secret for `X-Worker-Secret` on `/internal/worker/tick` (`>= 32` chars) |
| `NODE_ENV` | No | `development` | `development` \| `test` \| `production` |
| `PORT` | No | `4000` | HTTP port for `src/server.ts` |
| `CORS_ORIGINS` | No | `http://localhost:3000` | Comma-separated origins or `*` |
| `LOG_LEVEL` | No | `info` | `fatal` \| `error` \| `warn` \| `info` \| `debug` \| `trace` |
| `SHUTDOWN_TIMEOUT_MS` | No | `10000` | Graceful shutdown grace period |
| `JWT_EXPIRES_IN` | No | `1d` | Token lifetime (`<number><ms\|s\|m\|h\|d>`) |
| `AUTH_RATE_LIMIT_WINDOW_MS` | No | `900000` | Auth rate-limit window (15 min) |
| `AUTH_RATE_LIMIT_MAX` | No | `20` | Max auth requests per window |
| `DELIVERY_MAX_ATTEMPTS_DEFAULT` | No | `5` | Default delivery attempt budget (`1–20`) |
| `DELIVERY_TIMEOUT_MS_DEFAULT` | No | `10000` | Default outbound HTTP timeout (`1000–30000` ms) |
| `DELIVERY_RETRY_INITIAL_DELAY_MS` | No | `30000` | Initial retry backoff delay |
| `DELIVERY_RETRY_MAX_DELAY_MS` | No | `3600000` | Max retry backoff delay |
| `WORKER_BATCH_SIZE` | No | `4` | Max deliveries claimed per worker tick (`1–100`) |
| `WORKER_LEASE_MS` | No | `60000` | Claim lease duration (`35000–600000` ms) |
| `DESTINATION_ALLOW_PRIVATE` | No | `false` | **Dev-only** delivery-time escape hatch (forbidden in production) |

---

## API Reference

All responses use standard JSON envelopes:

- **Success**: `{ "success": true, "message": "...", "data": { ... } }`
- **Error**: `{ "success": false, "message": "...", "error": { "code": "...", "details": [...] } }`

### Health & Internal

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | None | API & database connectivity check (`200` ok / `503` degraded) |
| `POST` | `/internal/worker/tick` | `X-Worker-Secret` | Execute one bounded delivery worker tick |

### Authentication (`/api/v1/auth`, rate-limited)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | None | Register account (`name`, `email`, `password` 8–128 chars) |
| `POST` | `/api/v1/auth/login` | None | Authenticate and receive `{ token, user }` |

### Projects (`/api/v1/projects`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/projects` | JWT | Create a project |
| `GET` | `/api/v1/projects` | JWT | List owned projects (`?page=1&pageSize=20`) |
| `GET` | `/api/v1/projects/:projectId` | JWT | Get project details |
| `PATCH` | `/api/v1/projects/:projectId` | JWT | Update `name` and/or `description` (`null` clears) |
| `DELETE` | `/api/v1/projects/:projectId` | JWT | Soft-delete project and cascade revoke/deactivate/cancel |

### API Keys (`/api/v1/projects/:projectId/api-keys`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/projects/:projectId/api-keys` | JWT | Mint key (returns `plaintextKey` **once**) |
| `GET` | `/api/v1/projects/:projectId/api-keys` | JWT | List project keys (active & revoked) |
| `DELETE` | `/api/v1/projects/:projectId/api-keys/:keyId` | JWT | Idempotently revoke an API key |

### Endpoints & Subscriptions (`/api/v1/projects/:projectId/endpoints`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/.../endpoints` | JWT | Register HTTPS endpoint (returns `signingSecret` **once**) |
| `GET` | `/.../endpoints` | JWT | List active/inactive endpoints |
| `GET` | `/.../endpoints/:endpointId` | JWT | Get endpoint details |
| `PATCH` | `/.../endpoints/:endpointId` | JWT | Update `url`, `description`, `timeoutMs`, `maxAttempts` (`null` resets override) |
| `POST` | `/.../endpoints/:endpointId/activate` | JWT | Activate endpoint |
| `POST` | `/.../endpoints/:endpointId/deactivate` | JWT | Deactivate endpoint & cancel pending deliveries |
| `DELETE` | `/.../endpoints/:endpointId` | JWT | Soft-delete endpoint & cancel pending deliveries |
| `POST` | `/.../endpoints/:endpointId/subscriptions` | JWT | Subscribe active endpoint to an `eventTypeId` |
| `GET` | `/.../endpoints/:endpointId/subscriptions` | JWT | List endpoint subscriptions |
| `DELETE` | `/.../endpoints/:endpointId/subscriptions/:subscriptionId` | JWT | Remove subscription |

### Event Types (`/api/v1/projects/:projectId/event-types`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/.../event-types` | JWT | Register dotted event type (`order.paid`) |
| `GET` | `/.../event-types` | JWT | List event types |
| `DELETE` | `/.../event-types/:eventTypeId` | JWT | Hard-delete unused event type (`409` if referenced) |

### Event Ingestion & Delivery Retry

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/events` | `X-API-Key` + `Idempotency-Key` | Ingest event (`202` created / `200` idempotent replay / `409` payload mismatch) |
| `POST` | `/api/v1/projects/:projectId/deliveries/:deliveryId/retry` | JWT | Grant one manual retry (`failed`, `dead_lettered`, or `cancelled` on active endpoint) |

---

## Outbound Webhook Signing

Every outbound HTTP `POST` delivered by the worker includes:

```text
Content-Type: application/json
User-Agent: webhook-platform/0.1
X-Webhook-Id: <delivery UUID>
X-Webhook-Event-Id: <event UUID>
X-Webhook-Event-Type: <event type name>
X-Webhook-Timestamp: <unix seconds>
X-Webhook-Attempt: <attempt number>
X-Webhook-Signature: t=<unix>,v1=<HMAC-SHA256 hex of "${t}.${rawBody}">
```

---

## Project Structure

```text
backend/
├── api/                  # Vercel serverless entry points (index.ts, worker-tick.ts)
├── prisma/               # Prisma schema & SQL migrations
├── src/
│   ├── config/           # Validated environment config
│   ├── controllers/      # Route handlers
│   ├── db/               # Prisma client & connectivity checks
│   ├── middleware/       # JWT auth, API key auth, worker secret, rate limit, Zod validate, error handler
│   ├── routes/           # Express 5 routers
│   ├── services/         # Domain logic & delivery worker engine
│   ├── types/            # Shared TypeScript interfaces
│   ├── utils/            # Crypto, HMAC, SSRF URL validation, canonical JSON, retry policy
│   ├── validators/       # Strict Zod schemas
│   ├── app.ts            # Express app builder
│   ├── server.ts         # Local HTTP server with graceful shutdown
│   └── run-worker-tick.ts# CLI one-shot worker tick
├── tests/                # Vitest integration & unit suites
├── DEPLOYMENT.md         # Vercel deployment guide
└── vercel.json           # Serverless rewrites & maxDuration config
```
