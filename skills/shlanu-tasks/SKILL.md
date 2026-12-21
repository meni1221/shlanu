---
name: shlanu-tasks
description: Manage Shlanu family tasks via MCP: list, create and complete household tasks. Use when a Shlanu user asks about family tasks.
---

# shlanu-tasks

Tools (POST https://shlanu.com/v1/mcp, personal token, scopes tasks:read/tasks:write): list_tasks {status?,limit,cursor}, create_task {title,description?,dueAt?,idempotencyKey?}, complete_task {id}. Sandbox token shlanu_sandbox_demo = read-only demo. Family comes from the token; never guess ids.

Docs: https://shlanu.com/developers
