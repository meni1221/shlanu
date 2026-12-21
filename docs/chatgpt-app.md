# ChatGPT app — submission prep (not yet submitted)

Shlanu is not listed in the ChatGPT app directory. This file prepares the
submission; publishing requires the owner's OpenAI developer account and
OpenAI review.

- App name: Shlanu — Smart Family Management (שלנו)
- Description: Shlanu is a smart family management platform that helps
  families organize tasks, schedules, shopping and budget in one place.
  In ChatGPT, users can ask about family tasks and calendar, add tasks
  and shopping items, and see a budget summary.
- MCP server: POST https://shlanu.com/v1/mcp (Streamable HTTP)
- Tools: list_tasks, create_task, complete_task, list_events,
  list_shopping, add_shopping_item, budget_summary (all with
  outputSchema + structuredContent; list_tasks/list_events declare
  _meta.ui.resourceUri MCP Apps resources)
- Auth: OAuth 2.1 (authorization code + PKCE S256, dynamic client
  registration and Client ID Metadata Documents, rotating refresh tokens,
  revocation). Discovery: https://shlanu.com/.well-known/oauth-protected-resource
  -> https://shlanu.com/.well-known/oauth-authorization-server.
  Personal API tokens from Settings also work for scripts/SDK.
- Privacy: https://shlanu.com/privacy · Terms: https://shlanu.com/terms
- Sandbox for reviewers: Bearer shlanu_sandbox_demo (read-only demo data)
- Test prompts: "What family tasks are open?", "Add milk to the shopping
  list", "What's on the family calendar this week?"
