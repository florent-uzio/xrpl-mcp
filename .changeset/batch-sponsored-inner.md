---
'@florent-uzio/xrpl-mcp': minor
---

`submitBatch` supports sponsored inner transactions (XLS-68): set `Sponsor` and `SponsorFlags` 2 on an inner transaction, add the Sponsor's seed to `innerSeeds` (test networks) and it signs the Batch. The `SponsorSignature` placeholder is added automatically, and `spfSponsorFee` is refused on inner transactions. `LastLedgerSequence` is documented as allowed on inner transactions.
