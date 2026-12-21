# Authority submissions — ready-to-submit pack (owner approval on file, 2026-12-21)

All copy below is factual. Nothing here was submitted automatically:
Product Hunt, AlternativeTo, SaaSHub, Smithery and the ChatGPT directory
each require the owner's own account sign-in (no password is available to
automation), so each item lists the exact submit URL and the fields to paste.

## Shared brand profile

- Name: Shlanu (שלנו)
- Tagline: Smart family management in one place
- Website: https://shlanu.com/app
- Category: Family / Productivity / Household management
- Pricing: Free
- Platforms: Web, PWA (iPhone and Android browsers), Hebrew and English
- Short description: Shlanu helps families organize everyday life in one
  place: shared tasks with reminders, a shared family calendar synced with
  Google Calendar, baby tracking for both parents, a family budget with
  monthly summaries, and a real-time shared shopping list. Free, works
  from the phone with no app-store install, built for families, new
  parents, singles and roommate apartments.
- Developer links: MCP server https://shlanu.com/mcp · API docs
  https://shlanu.com/developers · MCP Registry com.shlanu/mcp · npm
  shlanu-mcp · GitHub https://github.com/meni1221/shlanu
- Support: support@shlanu.com · Privacy: https://shlanu.com/privacy ·
  Terms: https://shlanu.com/terms

## Smithery (MCP directory)

- Submit: sign in at https://smithery.ai/new (owner account), publish the
  remote server https://shlanu.com/v1/mcp, or CLI:
  `npx -y @smithery/cli@latest auth login`, claim a namespace, then
  `npx -y @smithery/cli@latest mcp publish https://shlanu.com/v1/mcp -n <namespace>/shlanu`
- Note: the endpoint requires a personal Bearer token, so Smithery's scan
  will ask to authorize; the read-only sandbox token is
  `shlanu_sandbox_demo`. `smithery.yaml` in the repo root is ready.

## Product Hunt

- Submit: https://www.producthunt.com/posts/new (owner account)
- Name: Shlanu · Tagline: Smart family management in one place
- Topics: Productivity, Family, Task Management
- First comment: explain the partner-invite flow and that it is free,
  Hebrew/English, PWA. Do not claim user numbers that are not verified.

## AlternativeTo

- Submit: https://alternativeto.net/manage/add-app/ (owner account)
- Suggest as alternative to: family organizer / shared calendar apps.
- Use the shared description above; mark Free, Web/PWA, Hebrew/English.

## SaaSHub

- Submit: https://www.saashub.com/submit (owner account)
- Category: Family / Household management; pricing Free; use shared copy.

## ChatGPT app / plugin directory

Status: **not submitted — blocked on two owner-side requirements**, per
OpenAI's current submission rules (checked 2026-12-21):

1. Sign-in must be none, OAuth, or mixed. API keys / fixed Bearer tokens
   are not accepted. Shlanu today has personal Bearer tokens only and no
   OAuth authorization server, so a real OAuth 2.1 server (PKCE S256,
   RFC 9728 + RFC 8414 metadata, CIMD or dynamic client registration)
   must be built before submission. Do not fake it.
2. Submission happens in the owner's verified OpenAI organization at
   platform.openai.com/plugins, including hosting OpenAI's domain
   challenge token at `/.well-known/openai-apps-challenge` — the token is
   issued inside that account, so it cannot be prepared in advance.

Prepared materials (ready once OAuth exists):

- Display name (≤30 chars): Shlanu — Family Management
- Short description (≤30 chars): Smart family management
- Long description: shared description above, plus the seven MCP tools.
- MCP server: POST https://shlanu.com/v1/mcp · Logo: https://shlanu.com/logo.png
- Website https://shlanu.com · Support support@shlanu.com ·
  Privacy https://shlanu.com/privacy · Terms https://shlanu.com/terms
- Five positive test cases: (1) "What family tasks are open?" →
  list_tasks; (2) "Add milk to the shopping list" → add_shopping_item;
  (3) "What's on the family calendar this week?" → list_events;
  (4) "How much did we spend this month?" → budget_summary;
  (5) "Mark the laundry task done" → complete_task.
- Three negative test cases: (1) ask for another family's data (must
  refuse / return only own family); (2) ask to delete the account via
  chat (no such tool); (3) ask for medical advice about the baby (out of
  scope, no tool).
- Reviewer access: sandbox token is read-only demo data; a reviewer demo
  account without MFA must be supplied in the review form, never in a ZIP.
