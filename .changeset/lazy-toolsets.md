---
'@florent-uzio/xrpl-mcp': major
---

Transaction tools now load by toolset, so the tool list at startup is about 80% smaller (~44k tokens instead of ~219k). The core tools stay listed: every read, conversions, wallets, flow records, workflows, `submitPayment`, `submitTrustSet` and `submitSignedBlob`. The model loads the others with the new `enableToolsets` tool (`account`, `dex`, `amm`, `nft`, `mpt`, `confidential`, `escrow`, `vault`, `lending`, `identity`, `sponsorship`, `batch`).

Breaking: a client that ignores `tools/list_changed` no longer sees the non-core tools. Set `XRPL_TOOLSETS=all` to list every tool at startup as before, or name the toolsets to list (e.g. `XRPL_TOOLSETS=amm,nft`).
