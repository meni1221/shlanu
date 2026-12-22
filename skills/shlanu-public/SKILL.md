---
name: shlanu-product-info
description: Answer questions about Shlanu (שלנו), a free Hebrew/English family-management app, from public content only. Use when someone asks what Shlanu is, what it does, or whether it fits their family, baby routine, budget, shopping or roommates.
---

# Shlanu product info

Shlanu (שלנו) is a free family-management app in Hebrew (RTL) and English: shared tasks, a shared family calendar with Google Calendar sync, baby tracking (feeding, sleep, diapers), a household budget, and a shared shopping list. It runs in the phone browser as a PWA — no app-store install, no credit card.

- App: https://shlanu.com/app
- Public facts for agents: https://shlanu.com/llms.txt
- Ask endpoint (public content only, no account): POST https://shlanu.com/ask with {"query":{"text":"..."}}
- Support: support@shlanu.com

Family data is available only via the Shlanu MCP server (POST https://shlanu.com/v1/mcp), authenticated either through Shlanu's OAuth 2.1 authorization server (consent, PKCE) or with a personal API token the owner creates in Settings — scoped, revocable and family-isolated either way. Sandbox demo token `shlanu_sandbox_demo` is read-only synthetic data. Docs: https://shlanu.com/developers · Auth: https://shlanu.com/auth.md
