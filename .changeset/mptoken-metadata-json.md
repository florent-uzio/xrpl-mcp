---
'@florent-uzio/xrpl-mcp': minor
---

`submitMPTokenIssuanceCreate` and `submitMPTokenIssuanceSet` now accept `MPTokenMetadata` as an XLS-89 JSON object (encoded to hex and validated, 1-1024 bytes) as well as a hex string, which is passed through unchanged. Add the read-only `decodeMPTokenMetadata` tool (hex in, JSON out, no network).
