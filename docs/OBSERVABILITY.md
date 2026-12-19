# Observability: usage counts and error monitoring

Two separate things, both privacy-first and both without a third-party
tracker on the page.

## Anonymous usage counts (live, nothing to configure)

The web client tells our own API "this page was opened" on each route
change (`apps/web/src/lib/analytics.ts`), and the API adds one to that
page's daily counter (`apps/api/src/modules/analytics`). A stored row is
only `(day, page name, count)` in `analytics_daily_counts`:

- Page names come from a fixed allowlist; URLs with ids or tokens are
  never counted.
- No user, family, IP address, cookie, device or referrer is stored, so a
  count cannot be traced to a person.
- The privacy policy (Hebrew and English) describes this counting.

To read the last 30 days:

```bash
curl -H "x-digest-secret: $DIGEST_SECRET" \
  https://shlanu.onrender.com/api/v1/analytics/summary
```

The summary route uses the same shared secret as the scheduler routes and
is open only when the deployment has not set `DIGEST_SECRET`.

## Anonymous error counts (live, nothing to configure)

Unexpected failures are counted on our own server, with no third-party
service and no account to create:

- API: the exception filter counts every 5xx by fingerprint — error class,
  method and normalized route (`TypeError:POST /api/v1/tasks`), with ids and
  query strings stripped (`apps/api/src/logging/error-recorder.ts`).
- Web: a render error is counted by class name and allowlisted page
  (`TypeError:page_tasks`) through `POST /api/v1/errors/report`.
- A stored row is only `(day, source, fingerprint, count)` in
  `error_daily_counts`: no message, stack, user, family, IP address or
  cookie, so a count cannot be traced to a person. Stacks stay in the
  deployment log, findable by request id. The privacy policy describes
  this counting.

To read the last 30 days:

```bash
curl -H "x-digest-secret: <redacted>" \
  https://shlanu.onrender.com/api/v1/errors/summary
```

The summary route requires `DIGEST_SECRET` and stays closed without it.

## Error monitoring with Sentry (optional, off until keys are set)

For full stack traces beyond the counts above, Sentry reporting is wired
on both sides and stays a no-op until a DSN is configured, so nothing is
sent anywhere today:

- Web: `apps/web/src/lib/sentry.ts` loads the SDK lazily only when
  `VITE_SENTRY_DSN` was present at build time. Tracing is off and every
  `dataCollection` category (user info, cookies, headers, bodies, query
  params) is disabled.
- API: `apps/api/src/logging/sentry.ts` reports unexpected 5xx failures
  only when `SENTRY_DSN` is set in the environment.

To turn it on (owner action, free tier is enough):

1. Create a free account at sentry.io and two projects: one **Browser
   JavaScript** (web) and one **Node.js** (API). Copy each project's DSN.
2. Web: in Cloudflare, Worker `shlanu` → Settings → Build → Variables,
   add `VITE_SENTRY_DSN` with the web DSN (production and previews), then
   redeploy so the build picks it up.
3. API: in Render, service `shlanu` → Environment, add `SENTRY_DSN` with
   the API DSN and save; Render redeploys automatically.
4. Verify: trigger a harmless error (or check Sentry's onboarding test
   event) and confirm it arrives in the right project. No personal data
   should appear in the event.

Turning it off again is removing the two variables and redeploying.
