---
'@florent-uzio/xrpl-mcp': minor
---

Transaction tool inputs no longer list the fields the server fills itself: `Fee`, `Sequence`, `LastLedgerSequence` and `NetworkID` (autofilled), and `SigningPubKey`, `TxnSignature`, `Signers` and `SponsorSignature` (set by signing). That makes the full tool list about 25% smaller (~163k tokens instead of ~219k). These fields are now dropped if a model still sends them, so an explicit Fee, Sequence or LastLedgerSequence is no longer honored on the `submit*` tools. `prepareLoanSet` keeps `LastLedgerSequence` for an absolute expiry.
