# Publishing Shlanu externally — status

Updated 2026-12-22. Budget rule: ₪0 — free routes only; anything that turns
out to cost money is documented here and not paid without a new owner
decision.

## Published

1. **npm SDK/CLI `shlanu-mcp`** — published (`shlanu-mcp@0.1.0`):
   https://www.npmjs.com/package/shlanu-mcp. Note: npm may still show the
   `0.0.0-stage` placeholder as `latest` while the staged release is under
   review; the package itself is live.
2. **MCP Registry** — live as `com.shlanu/mcp` (v1.1.0) from the root
   `server.json`: https://registry.modelcontextprotocol.io/v0/servers?search=shlanu
3. **skills.sh** — live with the skills in `skills/`:
   `npx skills add meni1221/shlanu`.

## Submitted / handled, awaiting the other side

4. **Product Hunt** — launch scheduled/handled by the owner (@shlanu);
   gallery and copy prepared in advance.
5. **AlternativeTo** — listing submitted, pending their review.
6. **Smithery** — listing requested by email (no self-serve route was
   available); `smithery.yaml` in the repo root is the ready config.

## Blocked on a paid step (not paid)

7. **ChatGPT app / plugin directory** — the technical side is ready: a real
   OAuth 2.1 authorization server (PKCE) plus personal tokens and a read-only
   sandbox, MCP at https://shlanu.com/v1/mcp, privacy
   https://shlanu.com/privacy, terms https://shlanu.com/terms, icon
   https://shlanu.com/logo.png, sandbox token `shlanu_sandbox_demo` for
   review. Submission itself is blocked on OpenAI's **$5 developer identity
   verification**, which was **not paid** (owner's ₪0 budget). Do not submit
   or pay without an explicit new owner decision.

## Left for the owner

8. **SaaSHub** — bars AI agents from submitting, so it is left for the owner
   to submit manually with the copy in `docs/authority-submissions.md`.
