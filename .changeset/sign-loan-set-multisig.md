---
'@florent-uzio/xrpl-mcp': minor
---

`signLoanSet` accepts `signerSeeds` (instead of `seed`) to multisign as a LoanSet Account that has a signer list, and `counterpartySignerSeeds` (instead of `counterpartySeed`) for a multisigning Counterparty, so a loan broker with a signer list can originate a loan. `prepareLoanSet` now describes how a multisigned Account signs.
