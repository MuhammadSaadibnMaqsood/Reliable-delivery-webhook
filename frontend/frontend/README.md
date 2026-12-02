# HookRelay — Webhook Platform Frontend

Dashboard and control plane for the Reliable Webhook Delivery Platform, built with **Next.js 16 (App Router + Turbopack)**, **React 19**, **Tailwind CSS v4**, and **TypeScript**.

## Features

- **Authentication (`/login`, `/register`)**: JWT-backed login and registration aligned with backend validation (`name` 1–100 chars, `password` 8–128 chars), automatic login after signup, and automatic session cleanup on `401`.
- **Live Backend Status**: Queries `GET /health` to surface live API and PostgreSQL connectivity in the landing footer and dashboard sidebar.
- **Projects Management (`/dashboard`, `/dashboard/projects/[projectId]`)**:
  - Paginated project listing (`GET /api/v1/projects`) and project creation.
  - Project overview metrics (endpoints, event types, active API keys), quick-start cURL guide, settings editor (`PATCH` supporting clearing description), and soft-delete cascade confirmation with post-delete summary.
- **Endpoints & Subscriptions (`/endpoints`, `/endpoints/[endpointId]`)**:
  - Register HTTPS endpoints with optional `timeoutMs` (`1000–30000`) and `maxAttempts` (`1–20`) overrides.
  - One-time `signingSecret` (`whsec_...`) reveal modal with copy button and Node.js HMAC-SHA256 verification example.
  - Activate / deactivate endpoints (displays `pendingDeliveriesCancelled` count) and edit or reset overrides back to platform defaults.
  - Subscribe / unsubscribe active endpoints to project event types.
- **Event Types Registry (`/event-types`)**: Create dot-notation event types (`order.paid`, `user.signup_completed`) and safely delete unused types (surfaces `409` reference counts if in use).
- **API Keys (`/api-keys`)**: Mint scoped `whk_` project keys with a one-time `plaintextKey` reveal modal, view prefixes and `lastUsedAt`, and idempotently revoke keys.
- **Event Ingestion Playground & Manual Retry (`/events`)**:
  - Test `POST /api/v1/events` directly from the UI with `X-API-Key`, generated/custom `Idempotency-Key`, JSON object payload editor, live `202` / `200` / `409` feedback, and copyable cURL generator.
  - Trigger manual retries on `failed`, `dead_lettered`, or `cancelled` deliveries via `POST /api/v1/projects/:projectId/deliveries/:deliveryId/retry`.
  - *(Note: Event and delivery list/read APIs are scheduled in the backend's Phase 6 roadmap, so the UI provides direct ingestion testing and retry-by-ID without mocking unimplemented list endpoints.)*

---

## Tech Stack

- **Framework**: Next.js `16.4.6` (App Router, Cache Components, Turbopack)
- **UI**: React `19.3`, Tailwind CSS `v4`, `lucide-react`, `clsx`, `tailwind-merge`
- **Language**: TypeScript `^5`

---

## Prerequisites

- **Node.js** `>= 20`
- Running **backend API** (defaults to `http://localhost:4000` per `backend/.env`)

---

## Local Setup

1. **Install dependencies**:

   ```bash
   cd frontend/frontend
   npm install
   ```

2. **Configure environment variables**:

   Ensure `.env.local` in `frontend/frontend/` points to your backend URL (port `4000` by default):

   ```env
   NEXT_PUBLIC_API_URL=http://localhost:4000
   ```

3. **Start the development server**:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start Next.js dev server on port `3000` |
| `npm run build` | Build production bundle (`next build`) |
| `npm start` | Serve production build (`next start`) |
| `npm run lint` | Run ESLint across the frontend |

---

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Landing page, platform overview, and live backend health status |
| `/login` | Sign in with email and password |
| `/register` | Create an account and auto-sign in |
| `/dashboard` | Paginated projects list and project creation |
| `/dashboard/projects/[projectId]` | Project overview, quick-start snippet, settings, and deletion |
| `/dashboard/projects/[projectId]/endpoints` | Register, activate/deactivate, and delete endpoints |
| `/dashboard/projects/[projectId]/endpoints/[endpointId]` | Endpoint config, subscriptions manager, and HMAC verification guide |
| `/dashboard/projects/[projectId]/event-types` | Manage project event type registry |
| `/dashboard/projects/[projectId]/api-keys` | Mint and revoke project API keys |
| `/dashboard/projects/[projectId]/events` | Test `POST /api/v1/events` ingestion and trigger manual delivery retries |

---

## Project Structure

```text
frontend/frontend/
├── app/
│   ├── layout.tsx                                          # Root layout with AuthProvider & ToastProvider
│   ├── page.tsx                                            # Public landing page + /health status
│   ├── login/page.tsx                                      # Login page
│   ├── register/page.tsx                                   # Registration page
│   └── dashboard/
│       ├── page.tsx                                        # Projects dashboard
│       └── projects/[projectId]/
│           ├── page.tsx & project-overview-view.tsx        # Project overview & settings
│           ├── endpoints/page.tsx & endpoints-view.tsx     # Endpoints management
│           ├── endpoints/[endpointId]/page.tsx & endpoint-detail-view.tsx
│           ├── event-types/page.tsx & event-types-view.tsx # Event types registry
│           ├── api-keys/page.tsx & api-keys-view.tsx       # API keys management
│           └── events/page.tsx & events-view.tsx           # Ingestion tester & manual retry
├── components/
│   ├── layout/dashboard-shell.tsx                          # Sidebar, breadcrumbs, user menu, backend status
│   ├── providers/                                          # AuthProvider & ToastProvider
│   └── ui/                                                 # Reusable UI primitives (Button, Card, Dialog, SecretModal, etc.)
└── lib/
    ├── api.ts                                              # Typed fetch wrapper for all backend routes
    ├── types.ts                                            # Domain & API payload TypeScript interfaces
    └── utils.ts                                            # Formatting, regex patterns, and error helpers
```
