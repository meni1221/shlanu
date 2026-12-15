# Shlanu

> כל מה שהמשפחה צריכה, במקום אחד

Shlanu is a family life management SaaS application that helps families coordinate daily tasks, schedules, baby routines, household spending, and reminders through a shared, secure workspace.

## Features

- **Task Management** — Create, assign, and track family tasks
- **Family Calendar** — Coordinate events and schedules
- **Baby Tracker** — Log feeding, sleep, and diaper changes
- **Family Budget** — Track expenses and budgets
- **Notifications** — In-app notifications, plus push to the phone's lock screen
- **Sign in with Google** — Optional one-tap sign-in; email and password always work
- **Multi-language** — Hebrew (RTL) and English (LTR)
- **Responsive** — Mobile-first design
- **Accessible** — Keyboard navigation, skip links, and an on-page accessibility panel
- **Motion with restraint** — GSAP entrances that respect the reduced-motion setting

## Technology Stack

### Frontend
- React 18+ with TypeScript
- Vite
- Tailwind CSS
- TanStack Query
- React Router
- React Hook Form + Zod
- GSAP for motion

### Backend
- NestJS
- TypeScript
- Prisma (PostgreSQL ORM)

### Infrastructure
- PostgreSQL (Supabase in production)
- Docker Compose (optional, or the embedded local cluster)

## Quick Start

### Prerequisites
- Node.js 20+

### Setup

1. Clone the repository:
```bash
git clone <repository-url>
cd shlanu
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp apps/api/.env.example apps/api/.env
```

4. Start a local PostgreSQL (no installation: it runs the embedded binaries
   from `node_modules` and keeps its data in `apps/api/.pgdata`):
```bash
npm run db:start -w apps/api
```

5. Create the tables and seed demo data (optional):
```bash
npm run db:push -w apps/api
npm run db:seed
```

6. Start development servers:
```bash
npm run dev
```

7. Open http://localhost:5173

### Optional: Sign in with Google

Both sides read the same public OAuth client ID:

```bash
# apps/api/.env
GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
```

```bash
# apps/web/.env.local
VITE_GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
```

Create the client at
[Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials)
(Web application; add `http://localhost:5173` and the deployed site under
*Authorized JavaScript origins*, and publish the consent screen). With the
values unset the button is hidden and `POST /api/v1/auth/google` answers `503`.
The client secret is not used.

### Optional: Push notifications

Push lets a phone show a notification with the app closed. It needs one VAPID
key pair per environment:

```bash
npx web-push generate-vapid-keys
```

```bash
# apps/api/.env
VAPID_PUBLIC_KEY=BEl...
VAPID_PRIVATE_KEY=abc...
VAPID_SUBJECT=mailto:no-reply@shlanu.app
```

The public key is served to the browser by `GET /api/v1/push/config`, so it
does not need a second copy in the web build. Without the pair the server
reports push as off and the settings screen hides the switch.

Who gets what: every in-app notification keeps working as before, and the same
event is also pushed to each device the person registered. The settings screen
has a switch per type of update, and a switch that is off stops the push for
that type without stopping the in-app row.

Two platform notes worth knowing before testing: iOS only allows push from
16.4 and only for an app added to the home screen, and browsers require HTTPS
(or `localhost`) plus a user gesture — the permission prompt cannot be skipped.

### Demo Accounts
- **Email**: demo@shlanu.app / **Password**: demo1234
- **Email**: sarah@shlanu.app / **Password**: demo1234

### API Documentation

The API serves interactive OpenAPI 3 documentation at
**http://localhost:3001/api/docs** while the dev server runs, and the raw
document at `/api/docs-json`. Every route is grouped by tag and lists its
request body, response envelopes (`{ data }`, `{ data, hasMore }`,
`{ success: true }`) and error codes. Protected routes use the `session`
cookie, so sign in first and then use **Authorize** in the UI.

### CI/CD

- `.github/workflows/ci.yml` runs on every push and PR to `master`: lint, type
  checks, unit tests, build and the API end-to-end suite against a PostgreSQL
  service container.
- `.github/workflows/deploy.yml` builds the web app and deploys it to
  Cloudflare Workers (`apps/web/wrangler.jsonc`), then optionally triggers the
  API host through `API_DEPLOY_HOOK`. See [DEPLOYMENT.md](DEPLOYMENT.md) for the
  required secrets and the `API_ORIGIN` / `FRONTEND_URL` pair. If the Google
  button is enabled, the build also needs `VITE_GOOGLE_CLIENT_ID` (a repository
  variable) and the API host needs `GOOGLE_CLIENT_ID` with the same value.

## Project Structure

```
shlanu/
├── apps/
│   ├── web/              # React frontend
│   └── api/              # NestJS backend
├── packages/
│   └── shared-types/     # Shared TypeScript types
├── eslint.config.mjs    # Lint rules for the whole workspace
├── docs/                 # Documentation
├── docker-compose.yml    # Local infrastructure
└── README.md
```

## Documentation

- [Product Specification](docs/PRODUCT_SPEC.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
- [Security](docs/SECURITY.md)
- [Test Plan](docs/TEST_PLAN.md)

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start both frontend and backend |
| `npm run build` | Build all packages |
| `npm run lint` | Run ESLint |
| `npm run test` | Run tests |
| `npm run test:e2e` | Run the API end-to-end suite |
| `npm run db:start -w apps/api` | Start the local PostgreSQL cluster |
| `npm run db:push -w apps/api` | Apply the Prisma schema to the database |
| `npm run db:seed` | Seed demo data |

## License

Private — All rights reserved
