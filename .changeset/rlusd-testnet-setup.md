---
'@florent-uzio/xrpl-mcp': minor
---

New `rlusd-testnet-setup` workflow (`run_rlusd-testnet-setup`): creates a testnet or devnet wallet, funds it with XRP and creates its RLUSD trust line to the testnet RLUSD issuer. The test RLUSD itself comes from the tryrlusd.com faucet, which has no API: the result gives the address and tells the user to claim it there.
