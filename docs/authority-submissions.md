# Authority submissions — status and copy pack

Updated 2026-12-22. This started as a ready-to-submit pack; the status of
each directory is now recorded here so nothing is submitted twice. Budget
rule: ₪0 — free routes only.

## Status at a glance

| Directory | Status |
| --- | --- |
| Product Hunt | Launch scheduled/handled by the owner (@shlanu) |
| AlternativeTo | Submitted, pending review |
| Smithery | Listing requested by email (no self-serve); `smithery.yaml` ready |
| SaaSHub | Not submitted — bars AI agents; owner submits manually |
| ChatGPT app directory | **Blocked**: $5 OpenAI identity verification not paid (see below) |
| npm `shlanu-mcp` | Published (0.1.0) |
| MCP Registry `com.shlanu/mcp` | Live (1.1.0) |
| skills.sh | Live (`npx skills add meni1221/shlanu`) |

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

- Status: listing requested by email on 2026-12-21; there was no self-serve
  route. `smithery.yaml` in the repo root is the ready-to-publish config
  (remote server https://shlanu.com/v1/mcp).
- Auth note for their scan: OAuth 2.1 consent or a personal Bearer token;
  the read-only sandbox token is `shlanu_sandbox_demo`.

## Product Hunt

- Status: launch scheduled/handled by the owner (@shlanu), gallery prepared.
- Name: Shlanu · Tagline: Smart family management in one place
- Topics: Productivity, Family, Task Management
- First comment: explain the partner-invite flow and that it is free,
  Hebrew/English, PWA. Do not claim user numbers that are not verified.

## AlternativeTo

- Status: submitted, pending review.
- Suggested as alternative to: family organizer / shared calendar apps.
- Marked Free, Web/PWA, Hebrew/English, with the shared description above.

## SaaSHub

- Status: not submitted. SaaSHub bars AI agents from submitting, so this one
  is left for the owner to submit manually at https://www.saashub.com/submit
  with the shared copy (category Family / Household management, pricing Free).

## ChatGPT app / plugin directory

Status: **not submitted — blocked on a paid step that was not paid.**

The earlier technical blocker is gone: Shlanu now runs a real OAuth 2.1
authorization server (authorization code + PKCE S256, RFC 9728 + RFC 8414
metadata, dynamic client registration), alongside scoped personal API tokens
and a read-only sandbox. Sign-in for the directory can therefore be OAuth,
as OpenAI requires.

What remains is OpenAI's **$5 developer identity verification** for the
owner's organization. Under the owner's ₪0 budget it was **not paid**, so
the submission cannot proceed. Do not pay or submit without an explicit new
owner decision; if that decision changes, submission happens in the owner's
verified OpenAI organization at platform.openai.com/plugins, including
hosting OpenAI's domain challenge token at
`/.well-known/openai-apps-challenge` (issued inside that account).

Prepared materials (ready if the blocker is lifted):

- Display name (≤30 chars): Shlanu — Family Management
- Short description (≤30 chars): Smart family management
- Long description: shared description above, plus the MCP tools.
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
