# AGENTS.md — Shlanu

Guidance for AI coding agents working in this repository.

- Shlanu (שלנו) is a Hebrew/RTL family-management product: shared tasks, family calendar, baby tracking, budget, shopping, push, Google Calendar sync, PWA, Google sign-in. Live app: https://shlanu.com/app
- GitHub issues and PRs are in English; use a separate branch per change; merge only after green CI.
- Code style: readable, clean, generic, small components. All UI texts in constants files, all styling in SCSS files, both inside the component's folder.
- Privacy is a hard boundary: never expose or log users' family content; aggregate counts only. No external AI processing of expense data. Analytics (GA4) loads on public pages only, never inside /app.
- Agent-facing public surface (llms.txt, auth.md, /ask, .well-known catalogs) describes public content only. Family-data MCP access exists via the OAuth 2.1 authorization server (PKCE, DCR/CIMD, consent, rotating refresh), the auth.md service_auth claim ceremony, and personal API tokens — all scoped and family-isolated. Do not invent capabilities that do not exist.
- Languages: Hebrew, English, Spanish, French, German, Arabic, Russian and Brazilian Portuguese (pt-BR); Hebrew and Arabic are RTL.
- When updating legal documents, also update the "last updated" date, including in English.
