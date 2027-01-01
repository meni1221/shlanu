# Shlanu · שלנו

> כל מה שהמשפחה צריכה, במקום אחד

[![CI](https://github.com/meni1221/shlanu/actions/workflows/ci.yml/badge.svg)](https://github.com/meni1221/shlanu/actions/workflows/ci.yml)
[![Deploy](https://github.com/meni1221/shlanu/actions/workflows/deploy.yml/badge.svg)](https://github.com/meni1221/shlanu/actions/workflows/deploy.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node](https://img.shields.io/badge/Node.js-20%2B-5FA04E?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-proprietary-21483C?style=flat-square)](LICENSE)
[![Ora agent readiness](https://img.shields.io/badge/Ora-96%2F100%20A%2B%20%C2%B7%20%2386%20worldwide-21483C?style=flat-square)](https://ora.ai/score/shlanu.com)
[![AgentGrade](https://img.shields.io/badge/AgentGrade-100%2F100%20A%2B-21483C?style=flat-square)](https://shlanu.com/developers)

Shlanu is a mobile-first, installable PWA for family life management. It helps
families coordinate daily tasks, schedules, baby routines, household spending,
and reminders through a shared, secure workspace, in light or dark mode
(or following the system), and — with the owner's authorization — through
an AI assistant connected over MCP. The interface is available in
Hebrew (RTL), English, Spanish, French, German, Arabic (RTL), Russian and Brazilian Portuguese; the code, the API and this
document are in English.

- **Website** — <https://shlanu.com>
- **Live app** — <https://shlanu.com/app>
- **Support** — [support@shlanu.com](mailto:support@shlanu.com)
- **API** — <https://shlanu.onrender.com> · [interactive API docs](https://shlanu.onrender.com/api/docs) · [health](https://shlanu.onrender.com/health)
- **Built by** — [levi-tec](https://levi-tec.menilevi0533011599.workers.dev/)

## What's new (December 2026)

- **Agent-ready, measured** — [Ora](https://ora.ai/score/shlanu.com) scores
  shlanu.com **96/100, grade A+ (Leading), #86 worldwide** out of more than
  308,000 scanned sites, and AgentGrade scores it **100/100, A+ (53/53
  checks)**. The only scored Ora gap left is brand-name search visibility;
  the site schema names the brand `shlanu` (שלנו) and links its real
  profiles and listings via `sameAs`.
- **AI / MCP connection** — connect Muse, ChatGPT (manual connector) or any
  MCP client to your own family workspace: ask "what's on tomorrow?" or add
  shopping items, tasks and baby logs in plain conversation. OAuth 2.1 or a
  personal token, scoped and revocable; see *AI agents and developers* below.
- **Dark mode** — full dark palette with a Settings → Appearance choice:
  light, dark, or follow the system, synced across tabs with no white flash.
- **Glass theme** — an optional glassmorphism surface in Settings →
  Appearance (classic or glass), independent of light/dark: milky
  translucent blurred cards, chips, fields and navigation over a soft
  forest, sage and gold backdrop, with near-opaque popups over a dimmed
  backdrop and an opaque fallback on devices without backdrop blur
  and reduced transparency. Classic stays the default. The favicon and
  apple-touch icon switch to a matching glass version of the logo with the
  theme, in every size the site ships.
- **Centered popups** — every dialog opens in the center of the screen
  with the page behind it locked; when a popup is taller than the screen,
  only the popup itself scrolls, in classic and glass, light and dark.
- **8 full languages** — Hebrew (RTL), English, Spanish, French, German,
  Arabic (RTL), Russian and Brazilian Portuguese, including the legal pages.
- **Demo videos in every language** — a 24-second vertical (1080×1920)
  walkthrough of the calendar, live shopping list, baby tracker and QR
  partner invite, produced in all 8 supported languages for community posts.
- **Operator country segmentation** — the operator-only statistics endpoint
  breaks registered users down by coarse country (derived from the device
  timezone, two-letter code only — no IP, no precise location, no user
  content). Public stats stay aggregate-only; see
  [https://shlanu.com/stats.json](https://shlanu.com/stats.json).
- **Expense after shopping** — tap "Finished shopping" on the shopping
  list, enter the receipt total (or photograph the receipt, or upload an image
  of it from the device — free on-device OCR reads the total, the image is
  never uploaded), and the expense is added to the budget
  (Groceries category) with the bought items filled into its description;
  the bought items can be cleared in the same step, and items named on the
  scanned receipt are matched against the list, shown in the popup and
  removed from the list when the expense is saved.
- **Cheapest basket nearby (Israel)** — a card on the home and shopping
  screens compares your unbought list against the official daily
  price-transparency files of nearby stores (about 570 branches discovered
  nationwide) and shows the cheapest store, basket total and honest item
  coverage. It runs automatically on entry once location is approved and
  recalculates whenever the list changes, including a partner's realtime
  edits. Tapping the card opens every nearby basket with a per-item price
  breakdown; stores can be removed from the comparison (remembered on the
  device, restorable), and navigation opens a "navigate with" popup
  (Waze / Google Maps / Apple Maps). Tapping the card without location
  permission opens a centered explanation popup first (with how to
  unblock a previously denied permission in the browser settings), so
  the tap never silently does nothing. Location only with consent,
  rounded to about 1 km and not stored; see
  https://shlanu.com/articles/cheapest-basket
- **Legal and accessibility completed** — operator details, expanded
  privacy policy (subprocessors, retention, children, cookies), terms
  (age, responsibility for data about others, Israeli law) and a full
  accessibility statement (Israeli Standard 5568 AA / WCAG 2.0), updated
  27 December 2026 in all 8 languages.

Try it: **<https://shlanu.com/app>** — a website/PWA, added to the home
screen as a shortcut; no store download needed.

The API runs on Render's free tier; a periodic keep-alive ping from the
Cloudflare Worker (see *API keep-alive* below) keeps it from sleeping between
visits.

## Screenshots

Current interface, shown with fictional demo data: time-of-day greeting,
family invite in the header, per-member budgets with a last-month summary,
and the collapsed Google Calendar sync line.

| Dashboard | Tasks |
|-----------|-------|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Tasks](docs/screenshots/tasks.png) |

| Calendar | Budget |
|----------|--------|
| ![Calendar](docs/screenshots/calendar.png) | ![Budget](docs/screenshots/budget.png) |

| Baby tracker | Settings — notifications |
|--------------|--------------------------|
| ![Baby tracker](docs/screenshots/baby.png) | ![Settings](docs/screenshots/settings.png) |

<img src="docs/screenshots/mobile.png" alt="Mobile dashboard" width="320">

## Videos

Fully produced in-house with Hebrew narration, the app palette and RTL captions (1920×1080, 30 fps):

| Video | Length | Storyboard |
|-------|--------|------------|
| [The Shlanu story](docs/videos/shlanu-story-30s.mp4) | 0:30 | [script](docs/videos/01-story-30s.md) |
| [Guided tour — 90-second tutorial](docs/videos/shlanu-tutorial-90s.mp4) | 1:30 | [script](docs/videos/02-tutorial-90s.md) |

### Ready for Stories (9:16)

Vertical `1080×1920` versions are ready for Instagram, WhatsApp, Facebook and Telegram Stories. The safe areas stay clear of the platform UI, and the end card adds a gold call-to-action:

| Video | Length | Notes |
|-------|--------|-------|
| [The Shlanu story — vertical](docs/videos/stories/shlanu-story-30s-1080x1920.mp4) | 0:30 | Single Story, 900 frames |
| [Guided tour — vertical (full)](docs/videos/stories/shlanu-tutorial-90s-1080x1920.mp4) | 1:30 | Full 9-step tutorial |
| [Guided tour — part 1](docs/videos/stories/shlanu-tutorial-story-part-1.mp4) | 0:24 | Intro, sign-in, sign-up, first tour |
| [Guided tour — part 2](docs/videos/stories/shlanu-tutorial-story-part-2.mp4) | 0:30 | Overview, tasks, calendar |
| [Guided tour — part 3](docs/videos/stories/shlanu-tutorial-story-part-3.mp4) | 0:21 | Baby tracker, budget |
| [Guided tour — part 4](docs/videos/stories/shlanu-tutorial-story-part-4.mp4) | 0:16 | Settings, pocket lock, end card |

### Demo walkthroughs in 8 languages

A 24-second vertical (1080×1920) demo — family calendar, live shopping list
with an item ticked off, baby routine, and the QR partner invite — produced
in Hebrew, English, Spanish, French, German, Arabic, Russian and Brazilian
Portuguese, music and on-screen text only, ending at
<https://shlanu.com/app>. These are the cuts used for community and group
posts; the renders are kept out of the repository.

Production notes and split timings: [stories-vertical.md](docs/videos/03-stories-vertical.md). A newer phone-call promo (parents' stressed call, then the app) is described in [04-promo-call.md](docs/videos/04-promo-call.md); its render is kept out of the repository.

## Features

- **Task Management** — Create, assign, and track family tasks
- **Family Calendar** — Coordinate events and schedules
- **Baby Tracker** — Log feeding, sleep, and diaper changes
- **Caregiver access** — Parents invite a caregiver to one baby's routine only (never shopping, budget, calendar or tasks); a caregiver can follow babies from several families beside their own home, and parents revoke access in one tap
- **Family Budget** — Track shared budgets and per-person budgets, naming who each expense belongs to
- **Shared shopping list** — One live list for the whole household, updated in real time; items can be edited (name and quantity) from the dashboard and the shopping screen
- **Cheapest basket nearby (Israel)** — The unbought list is priced against official daily price-transparency files of nearby stores (about 570 branches nationwide); the cheapest store shows on the home and shopping screens, auto-refreshes as the list changes, and tapping it opens all nearby baskets with per-item prices, removable stores and Waze / Google Maps / Apple Maps navigation. Location is consent-only, rounded to about 1 km and never stored
- **QR partner invite** — A one-time QR code (valid 15 minutes) lets a partner join the family by scanning, with any email
- **Share to Shlanu** — Share text or links from other apps straight into Shlanu (Web Share Target on Android/Chrome)
- **Google Calendar sync** — Optional two-way sync with a family Google Calendar, managed by the owner and synced periodically every 15 minutes
- **Family roles** — The owner can promote or demote members (owner/member), remove a member, and members can leave; removal revokes access immediately and the last owner cannot leave or be demoted
- **Family notifications** — In-app notifications from the header bell, plus push to the phone's lock screen, routed to the right people: baby updates go to all family members and name the reporter, task updates go to the assignee, and expense updates go to the expense owner
- **Morning Digest** — One notification at 07:00 local time: today's tasks, what is overdue, today's events and the last feeding
- **Installable PWA** — A full-screen install prompt helps keep the app on the home screen (Safari gets the two-step instructions instead), and a full-screen notification prompt guides enabling push notifications
- **Help** — A prominent help icon for help and feedback; support is also available at [support@shlanu.com](mailto:support@shlanu.com)
- **Pocket lock** — An optional four-digit code on the device, with an on-screen keypad and keyboard support
- **Guided tour** — The tutorial video plus a short walkthrough on the first visit, replayable from the account menu
- **Sign in with Google** — Optional one-tap sign-in; email and password always work
- **Dark mode** — Light, dark, or follow-the-system appearance (Settings → Appearance), applied instantly across tabs
- **Multi-language** — Hebrew (RTL), English, Spanish, French, German, Arabic (RTL), Russian and Brazilian Portuguese (pick in Settings → Profile → Language)
- **Operator country segmentation** — Registered users broken down by coarse country for the operator only (timezone-derived code, no IP or precise location); public stats remain aggregate counts
- **Anonymous first-party measurement** — Error counting and usage analytics are anonymous and first-party, kept on Shlanu's own server
- **Encrypted backups** — Daily encrypted database backups
- **Mobile / PWA focus** — Mobile-first, installable design; the bottom nav keeps the five daily screens (overview, tasks, calendar, baby, budget), with notifications in the header and settings in the account menu
- **Accessible** — Keyboard navigation, skip links, and an on-page accessibility panel
- **Motion with restraint** — GSAP entrances that respect the reduced-motion setting

## AI agents and developers

Shlanu exposes family data to AI agents only with the owner's authorization,
through an official **MCP server** (Streamable HTTP, JSON-RPC 2.0) at
`POST https://shlanu.com/v1/mcp` (alias `/mcp`; a browser `GET /mcp` serves
the documentation page). Authentication is either **OAuth 2.1** (authorization
code + PKCE, consent screen, scoped and revocable) or a **personal API token**
created in Settings — scoped, shown once, stored hashed, family-isolated.
A public **sandbox** token (`shlanu_sandbox_demo`) exercises the same server
read-only against synthetic demo data, and a public documentation MCP
(`POST https://shlanu.com/docs-mcp`) needs no token and holds no family data.

- **Developer guide** — <https://shlanu.com/developers> (auth, endpoints,
  tools, pagination, sandbox, examples); machine-readable summary for agents
  at <https://shlanu.com/llms.txt>, auth policy at <https://shlanu.com/auth.md>
- **API docs** — <https://shlanu.com/docs> · **API** —
  <https://shlanu.com/api> · **MCP server** — <https://shlanu.com/mcp> ·
  **SDK** — <https://shlanu.com/sdk> · **CLI** — <https://shlanu.com/cli> ·
  **Sandbox** — <https://shlanu.com/sandbox>
- **Product Hunt** — <https://www.producthunt.com/products/shlanu>
- **npm SDK + CLI** — [`shlanu-mcp`](https://www.npmjs.com/package/shlanu-mcp):
  `npm install shlanu-mcp` or `npx shlanu-mcp`
- **MCP Registry** — `com.shlanu/mcp` in the
  [official registry](https://registry.modelcontextprotocol.io/v0/servers?search=shlanu)
- **Agent skills** — `npx skills add meni1221/shlanu` (skills.sh; sources in
  [`skills/`](skills/))

Independent agent-readiness checks, sampled 27 December 2026:
[Ora](https://ora.ai/score/shlanu.com) **96/100, A+ Leading, #86 worldwide**
(Discovery 16/20, Access 30/30, Usability 40/40; the remaining scored gap is
brand-name search) and AgentGrade **100/100, A+, 53/53 checks**.

The tools cover the product surface — tasks, calendar, shopping, budget,
baby tracking, family, notifications and profile — with cursor pagination
and structured errors. Expense data is never sent to external AI processing;
budget insights are computed inside the system.

## Technology Stack

### Frontend
- [React](https://react.dev/) 18 with TypeScript
- [Vite](https://vite.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [TanStack Query](https://tanstack.com/query)
- [React Router](https://reactrouter.com/)
- [React Hook Form](https://react-hook-form.com/) + [Zod](https://zod.dev/)
- [GSAP](https://gsap.com/) for motion
- [Tabler Icons](https://tabler.io/icons) and the [Heebo](https://fonts.google.com/specimen/Heebo) typeface

### Backend
- [NestJS](https://nestjs.com/)
- TypeScript
- [Prisma](https://www.prisma.io/) (PostgreSQL ORM)
- [Socket.IO](https://socket.io/) for realtime updates
- [Web Push](https://github.com/web-push-libs/web-push) with VAPID keys

### Infrastructure
- PostgreSQL on [Supabase](https://supabase.com/) in production
- API on [Render](https://render.com/) (Docker)
- Web app on [Cloudflare Workers](https://developers.cloudflare.com/workers/)
- GitHub Actions for CI and deployment

## Quick Start

### Prerequisites
- Node.js 20+

### Setup

1. Clone the repository:
```bash
git clone https://github.com/meni1221/shlanu.git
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
SEED_DEMO_PASSWORD='<choose-a-local-password>' npm run db:seed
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
VAPID_SUBJECT=mailto:support@shlanu.com
```

The public key is served to the browser by `GET /api/v1/push/config`, so it
does not need a second copy in the web build. Without the pair the server
reports push as off and the settings screen hides the switch.

Who gets what: family notifications are routed by type — baby updates go to
all family members and name the reporter, task updates go to the assignee, and
expense updates go to the expense owner. Every in-app notification keeps
working as before, and the same event is also pushed to each device the person
registered. The settings screen has a switch per type of update, and a switch
that is off stops the push for that type without stopping the in-app row.

Two platform notes worth knowing before testing: iOS only allows push from
16.4 and only for an app added to the home screen, and browsers require HTTPS
(or `localhost`) plus a user gesture — the permission prompt cannot be skipped.

### Morning digest

Families get one summary a day, at 07:00 in their own timezone, instead of a
notification per item. It is triggered from outside the API, because the API's
free hosting sleeps: the Cloudflare Worker in front of the web app owns the
clock (`triggers.crons` in `apps/web/wrangler.jsonc`) and calls
`POST /api/v1/digest/run` every hour. The API decides who is due — the local
hour has to match `DIGEST_HOUR` (default 7) — and guarantees one digest per
person per local day and nothing at all on an empty day.

```bash
# Optional but recommended: the same value in the Worker and in the API
cd apps/web && npx wrangler secret put DIGEST_SECRET
```

Without it the route stays open, which is still contained: a run only does
anything in that hour, and never twice. See [DEPLOYMENT.md](DEPLOYMENT.md) for
the verification commands, and `GET /api/v1/digest/preview` (signed in) for the
message itself without sending it.

The digest is personal by design: only tasks assigned to that person (or to
nobody), today's events and the last feeding if a baby is tracked. It is
delivered in-app and to subscribed browsers only — there is no digest email.

### API keep-alive

The same Worker clock also pings `GET /health` on the API every ten minutes
(`*/10 * * * *` in `apps/web/wrangler.jsonc`). Render's free tier spins the
API down after fifteen idle minutes and the next visitor waits about a minute
for it to wake; the ping means that idle window never opens. The free tier
allows 750 instance hours a month and one always-on service uses about 730,
so this fits while the API is the only free web service on the account —
revisit the ping if a second one is added or the plan is upgraded.

### Google Calendar sync

A family owner can connect one Google Calendar to the family from the calendar
screen. Shlanu events are pushed to Google; Google events are pulled back into
Shlanu, and later changes sync both ways with incremental sync tokens.
Connected calendars also sync periodically, every 15 minutes, so changes made
on either side appear without anyone opening the app to trigger a sync. Setup
requires a Google OAuth client with the Calendar API enabled and these API
variables: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and optionally
`GOOGLE_CALENDAR_REDIRECT_URI` (default: `<API_URL>/api/v1/calendar/google/callback`).
Without the credentials the calendar card shows that sync is not configured and
the connect/sync routes answer `503`. See [DEPLOYMENT.md](DEPLOYMENT.md) for the
OAuth console steps. Stored tokens are encrypted with a key derived from
`GOOGLE_CLIENT_SECRET`.

### Error counting, analytics and backups

Production errors are counted anonymously on Shlanu's own server, and usage
analytics are anonymous and first-party as well — measurement stays with
Shlanu instead of being handed to a third-party tracker. The database is
backed up daily, and the backups are encrypted.

### Demo Accounts

The seed script creates two demo accounts for local review. No demo
credentials are published in this repository: you choose the demo password
yourself when seeding, through the `SEED_DEMO_PASSWORD` environment variable
(see Quick Start above), and the seed refuses to run without it. Never seed a
shared or production environment with a password anyone else knows, and
rotate the demo password if it was ever shared. For access to a hosted demo,
ask the maintainer.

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
  service container. It also runs `npm audit` and uploads the report.
- The web app deploys through **Cloudflare Workers Builds**: every push to
  `master` builds `packages/shared-types` and `apps/web`, then runs
  `wrangler deploy --config apps/web/wrangler.jsonc`. The build needs the
  `VITE_GOOGLE_CLIENT_ID` build variable (public OAuth client ID) or the Google
  button disappears, and the Worker keeps the `API_ORIGIN` secret pointing at
  the API. The API itself runs on Render and redeploys from `master`.
  `.github/workflows/deploy.yml` remains as a fallback path only; see
  [DEPLOYMENT.md](DEPLOYMENT.md) for the exact build/deploy commands.

`master` is the deployment branch; changes go through a short-lived branch and a
pull request. [CONTRIBUTING.md](CONTRIBUTING.md) covers the branch names, the
commit style and the checks to run before opening one.

## Project Structure

```
shlanu/
├── apps/
│   ├── web/              # React frontend
│   └── api/              # NestJS backend
├── packages/
│   └── shared-types/     # Shared TypeScript types
├── docs/                 # Documentation and screenshots
├── eslint.config.mjs     # Lint rules for the whole workspace
├── docker-compose.yml    # Local infrastructure
└── README.md
```

## Documentation

- [Product Specification](docs/PRODUCT_SPEC.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
- [Decisions](docs/DECISIONS.md)
- [Security](docs/SECURITY.md)
- [Security Checklist](SECURITY_CHECKLIST.md)
- [Test Plan](docs/TEST_PLAN.md)
- [Deployment Guide](DEPLOYMENT.md)
- [Contributing](CONTRIBUTING.md)
- [Legal documents](docs/legal) — the approved texts behind `/privacy` and `/accessibility`
- [Videos](docs/videos) — the 30-second story and the 90-second Hebrew tutorial, in 16:9 and Story-ready 9:16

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

Proprietary — see [LICENSE](LICENSE). The source is visible for review
(transparent, not open source); it is not licensed for reuse or
redistribution.

## Contact

Built and maintained by [levi-tec](https://levi-tec.menilevi0533011599.workers.dev/).
For support, email [support@shlanu.com](mailto:support@shlanu.com). For
questions, bug reports or access requests, open an
[issue](https://github.com/meni1221/shlanu/issues). The live app is at
<https://shlanu.com/app>.
