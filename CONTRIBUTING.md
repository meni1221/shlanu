# Contributing

Shlanu is a private project, published for review. Issues and suggestions are
welcome; unsolicited pull requests may be declined, so open an issue first when
the change is not a small fix.

This file describes how the repository is worked on, so the history stays
readable and `master` stays deployable.

## Branches

`master` is the only long-lived branch and mirrors production: every push to it
runs CI, and the web app is deployed from it.

Work happens on a short-lived branch, opened against `master`:

| Prefix | Use for | Example |
|--------|---------|---------|
| `feat/` | A new capability | `feat/push-notifications` |
| `fix/` | A bug fix | `fix/invite-redirect` |
| `refactor/` | Behaviour-preserving change | `refactor/notification-prefs` |
| `chore/` | Tooling, dependencies, docs | `chore/readme-screenshots` |
| `docs/` | Documentation only | `docs/deployment-guide` |

A branch that mixes a feature, a refactor and a formatting pass is three
branches, because a reviewer cannot separate the three in one diff.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/), in
English, with the subject in the imperative mood:

```
feat(push): deliver notifications to the phone
fix(auth): send invitation links to the pending-acceptance screen
docs(deploy): document the VAPID keys
```

The scope is the area of the code — `api`, `web`, `push`, `auth`, `db` — or a
feature name. The body explains *why*; the diff already shows *what*.

## Before opening a pull request

Run what CI runs, from the repository root:

```bash
npm run lint
npm run test
npm run test:e2e      # needs the local PostgreSQL cluster: npm run db:start -w apps/api
npm run build
```

Then check the four TypeScript projects, which the build does not cover:

```bash
npx tsc -p apps/web/tsconfig.json --noEmit
npx tsc -p apps/api/tsconfig.json --noEmit
```

## Code conventions

- **Components** live in their own folder with `index.tsx`; every function is a
  `const` arrow function, and the `any` type is not used.
- **Icons and fonts**: Tabler icons only, Heebo only. The lint config fails the
  build on an import from another icon set.
- **User-facing text** is Hebrew, and the layout is right-to-left. Dates, money
  and numbers go through the existing formatters rather than ad-hoc ones.
- **Popups** go through `ConfirmDialog`/`useConfirm()`; never a bare
  `window.confirm`, and destructive actions never fire on a double click.
- **Comments** explain the reason behind a non-obvious decision. A comment that
  restates the code is noise; a paragraph on why the obvious alternative was
  wrong is what a future reader needs.
- **Legal pages** (privacy, terms, accessibility): whenever one is edited,
  update its "last updated" date at the bottom of the page (and the English
  translation) to the date of the change.
- **Database changes** are a Prisma migration, committed with the schema change
  (`npm run db:migrate:dev -w apps/api -- --name <name>`). Production applies
  them on boot with `prisma migrate deploy`.

## Tests

- A bug fix comes with a test that fails without the fix.
- A new API route extends `apps/api/test/journey.e2e.spec.ts` (one long journey
  that signs up, uses every feature and cleans up after itself) or a unit test
  beside the code when the logic is pure.
- A new web helper gets a `*.spec.ts` next to it.

## Secrets

Nothing secret is committed: no `.env`, no keys, no tokens. `.env.example` and
`.env.production.example` document the keys a deployment needs, with placeholder
values only. If a secret leaks into a commit, rotate it — removing it from the
working tree does not remove it from the history.
