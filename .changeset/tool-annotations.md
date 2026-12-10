---
'@florent-uzio/xrpl-mcp': minor
---

Every tool now carries MCP annotations, so clients can auto-allow reads and ask before a write: `submit*` tools (including `submitSignedBlob` and `submitMultisigned`) are destructive ledger writes, `get*`, `prepare*` and `sign*` tools are read-only, local helpers are closed-world reads, `fundWalletWithFaucet` and `saveFlowRecord` are additive writes. Mastra updated to `@mastra/core` 1.89 and `@mastra/mcp` 2.13.
