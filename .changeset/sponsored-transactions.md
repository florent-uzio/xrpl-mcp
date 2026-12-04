---
'@florent-uzio/xrpl-mcp': minor
---

Sponsored transactions (XLS-68): every `submit*` transaction now accepts `Sponsor`, `SponsorFlags` and `SponsorSignature`. New `signAsSponsor` (testnet/devnet only) signs a transaction as both the account and its sponsor and returns a blob for `submitSignedBlob`; new `prepareSponsored` returns the unsigned transaction for each party to sign outside the server, on any network.
