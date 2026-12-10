---
'@florent-uzio/xrpl-mcp': minor
---

The `run_*` workflows report their progress: one MCP progress notification per step (`Step 2/5: Configures the issuer account ...`), then `Done` or `Stopped: <status>`. Clients that send a `progressToken`, such as Claude Code, can show it. The workflow tools also carry MCP annotations now (additive writes on test networks). Their names, descriptions, inputs and results are unchanged.
