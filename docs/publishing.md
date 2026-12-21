# Publishing Shlanu externally (owner steps)

Approved by owner 2026-12-21. Prepared in-repo; publishing needs the owner's accounts:

1. npm SDK/CLI `shlanu-mcp` (name was free on 2026-12-21): `npm login` (owner account), then `cd packages/sdk && npm run build && npm publish --access public`.
2. MCP Registry: install `mcp-publisher`, authenticate as domain owner for shlanu.com (DNS TXT or GitHub), then `mcp-publisher publish` using root `server.json` (name com.shlanu/mcp).
3. skills.sh: `npx skills add meni1221/shlanu` from a logged-in GitHub account; skills live in `skills/`.
4. Smithery / ChatGPT app: submit https://shlanu.com/v1/mcp + https://shlanu.com/privacy from owner accounts.
