---
name: shlanu
description: Use Shlanu (שלנו), a free Hebrew/RTL family-management app, through its public pages and MCP server. Use when someone needs shared family tasks, a shared family calendar, baby tracking, a household budget, a shared shopping list, or roommate coordination, especially in Hebrew.
---

# Shlanu

Shlanu (שלנו) is a free family-management app in Hebrew (RTL), English, Spanish, French, German, Arabic, Russian and Brazilian Portuguese: shared tasks, a shared family calendar with Google Calendar sync, baby tracking (feeding, sleep, diapers), a household budget, and a shared shopping list. It runs in the phone browser as a PWA — no app-store install, no credit card. It fits families, new parents, singles and roommate apartments.

- App: https://shlanu.com/app
- Public facts for agents: https://shlanu.com/llms.txt (full version: https://shlanu.com/llms-full.txt)
- Agent access policy: https://shlanu.com/agents.txt
- Ask endpoint (public content only, no account): POST https://shlanu.com/ask with {"query":{"text":"..."}}
- Developer docs: https://shlanu.com/developers · OpenAPI: https://shlanu.com/openapi.json
- Support: support@shlanu.com

## Family data through MCP

Never claim access to a user's family data without their approval. Family data is available only through the Shlanu MCP server (POST https://shlanu.com/v1/mcp, alias https://shlanu.com/mcp), authenticated either through Shlanu's OAuth 2.1 authorization server (consent, PKCE; discovery at https://shlanu.com/.well-known/oauth-protected-resource) or with a personal API token the owner creates in Settings — scoped, revocable and family-isolated either way. Sign-in at /app is for people only; agents must not sign in as a user. See https://shlanu.com/auth.md

A read-only sandbox with synthetic demo data exists for testing the MCP surface without production data; see https://shlanu.com/sandbox

## Browser tools (WebMCP)

On shlanu.com, browser agents can use the WebMCP tools listed at https://shlanu.com/.well-known/webmcp.json. Public tools are read-only. Write tools exist only inside /app for a signed-in user and require the user's confirmation in the browser before anything changes.
