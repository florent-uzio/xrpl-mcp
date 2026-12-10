---
'@florent-uzio/xrpl-mcp': patch
---

Smaller tool schemas: the full tool list is about 20% smaller (~131k tokens instead of ~163k). The transaction output schema is reduced to its fields, and how to read a result (`ok`, `tec*`, `delivered_amount`) moves to the server instructions. Memos and the shared amount schemas are shorter. Payment, AMM and NFT offer tools reuse the shared amount schemas, so a Payment token amount's `issuer` must now be a valid r-address. Common fields, `network` and `seed` have shorter descriptions.
