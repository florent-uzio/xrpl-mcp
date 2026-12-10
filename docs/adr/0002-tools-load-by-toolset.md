# Transaction tools load by toolset

The full tool list was about 219k tokens: 133 tools, three quarters of it in the `submit*` input schemas. A client that loads every tool definition up front spent most of its context on tools the session never used. The server now lists the core tools at startup (every read, conversions, wallets, flow records, workflows, `submitPayment`, `submitTrustSet`, `submitSignedBlob`: about 44k tokens) plus `enableToolsets`. That tool adds a toolset (`amm`, `nft`, `lending`, ...) to the running server with Mastra's `toolActions.add()`, which sends `tools/list_changed`. `XRPL_TOOLSETS` lists toolsets at startup (`all` for every tool).

Tool ids are unchanged (`docs/adr/0001`): a tool is either listed under its id or not listed at all. Hiding tools from clients that ignore `tools/list_changed` is a breaking change, so it shipped in a major release.

## Considered Options

- **Keep every tool listed, with lazy loading as an opt-in**: not breaking, but the default would stay at 219k tokens and almost nobody would turn it on.
- **Toolsets chosen only at startup (`XRPL_TOOLSETS`)**: works in every client, but the model cannot load a toolset it finds it needs mid-session.
- **One dispatcher tool (`callTool(id, input)`) or Mastra code mode**: the smallest list, but every call loses its own schema, annotations and allowlist entry (`mcp__xrpl__submitPayment`), and code mode needs a sandbox.
- **Rely on the client's own tool search** (Claude Code defers MCP tools): free, but only some clients do it.
