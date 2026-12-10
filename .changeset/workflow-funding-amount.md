---
'@florent-uzio/xrpl-mcp': minor
---

The mpt-issuance, iou-issuance, lending-setup and confidential-mpt workflows take an optional `fundingAmount` (XRP, max 1000): the faucet amount for each wallet they create. Left out, the faucet default applies.
