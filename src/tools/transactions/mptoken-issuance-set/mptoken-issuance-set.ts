import { MPTokenIssuanceSet } from 'xrpl'
import { isUndefined } from '../../../helpers'
import { useTransactionToolFactory } from '../factory'
import { encodeMetadataInput } from '../shared'
import { xrplMPTokenIssuanceSetSchema } from './mptoken-issuance-set.types'

const { createTransactionTool } = useTransactionToolFactory({
  inputSchema: xrplMPTokenIssuanceSetSchema,
})

export const submitMPTokenIssuanceSetTool = createTransactionTool<MPTokenIssuanceSet>({
  buildTransaction: ({ MPTokenMetadata, ...txn }) =>
    ({
      ...txn,
      ...(!isUndefined(MPTokenMetadata) && { MPTokenMetadata: encodeMetadataInput(MPTokenMetadata) }),
    }) as MPTokenIssuanceSet,
  toolId: 'submitMPTokenIssuanceSet',
  description: `Submit an MPTokenIssuanceSet transaction (issuer only) to lock/unlock balances or update an issuance. MPTokenMetadata takes an XLS-89 JSON object (encoded to hex for you) or a hex string.

Flags: 1 Lock, 2 Unlock (need CanLock; send alone, no DomainID; Holder optional). Irreversible enables, need DynamicMPT: 4 CanLock, 8 RequireAuth, 16 CanEscrow, 32 CanTrade, 64 CanTransfer, 128 CanClawback, 256 CanHoldConfidentialBalance (ConfidentialTransfer; no Holder).

Encryption keys (ConfidentialTransfer) are set without Holder or lock flags.

Errors: tecNO_PERMISSION (not CanLock, or field/flag immutable), temMALFORMED (no change, Holder with DomainID/keys, AuditorEncryptionKey without IssuerEncryptionKey), temINVALID_FLAG, temBAD_TRANSFER_FEE, tecNO_DST, tecOBJECT_NOT_FOUND.`,
})
