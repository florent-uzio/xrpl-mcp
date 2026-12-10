# xrpl-mcp

An MCP server whose tools and workflows let an AI client such as Claude Code query and transact on the XRP Ledger.

## Language

**Ledger submission**:
Sending a transaction to an XRPL network and waiting for its final, validated result. Every transaction the tools and workflows send goes through it.
_Avoid_: send, broadcast, submitTransaction

**tec result**:
A `tec*` result code: the transaction was included in a validated ledger but did not do what it asked, and the fee was still charged. It is final, so it is reported as a failure and never retried.
_Avoid_: soft failure, partial success

**Signed blob**:
A transaction already signed outside this server, as hex, ready to submit as is. The only way to submit on mainnet.
_Avoid_: signature (a signed blob holds the signature, plus every transaction field)

**Test network**:
An XRPL network where wallet seeds may be used: a known testnet, devnet or Xahau testnet URL, or one listed by the operator. Anything else is treated as mainnet.
_Avoid_: sandbox, non-mainnet

**Flow record**:
A saved summary of what a workflow run or a manual session created on a network: addresses, token and ledger entry IDs, transaction hashes, and on a test network the seeds needed to use the wallets again. Workflow results point to their flow record instead of carrying seeds.
_Avoid_: run log, wallet store

**Sponsor**:
An account that pays the fee and/or the reserve of another account's transaction (XLS-68). It is named in the transaction's `Sponsor` field, with `SponsorFlags` saying what it covers, and it signs too (`SponsorSignature`).
_Avoid_: payer, fee payer, delegate (a Delegate acts for Account; a Sponsor only pays)

**Toolset**:
A named group of transaction tools (`amm`, `nft`, `lending`, ...) that the server lists only once loaded, with `enableToolsets` or `XRPL_TOOLSETS`. Tools no toolset names are the core tools, listed from startup.
_Avoid_: plugin, module, tool group
