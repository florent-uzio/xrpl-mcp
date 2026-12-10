import { z } from 'zod'
import { xrplAddressSchema } from '../../../helpers'

// XRPL Common Transaction Fields schema
// Reference: https://xrpl.org/docs/references/protocol/transactions/common-fields

// Memos: repeated in every transaction tool, so only the array carries a description
export const xrplMemoSchema = z.object({
  MemoData: z.string().optional(),
  MemoFormat: z.string().optional(),
  MemoType: z.string().optional(),
})

export const xrplMemosSchema = z
  .array(z.object({ Memo: xrplMemoSchema }))
  .describe('Memos, hex values: MemoData (content), MemoType (relation), MemoFormat (e.g. MIME type)')

// Signer inner object schema
export const xrplSignerSchema = z.object({
  Account: z.string().describe('Address associated with this signature, as it appears in the signer list'),
  TxnSignature: z.string().describe('Hex signature for this transaction, verifiable using the SigningPubKey'),
  SigningPubKey: z.string().describe('Hex public key used to create this signature'),
})

// Signers wrapper schema
export const xrplSignersSchema = z
  .array(
    z.object({
      Signer: xrplSignerSchema,
    }),
  )
  .describe('Multi-signature entries authorizing this transaction (up to 32)')

/**
 * The common fields a tool input takes. Left out on purpose, to keep every transaction tool's schema small:
 * - Fee, Sequence, LastLedgerSequence, NetworkID: autofilled before signing (Sequence is 0 with a Ticket).
 * - SigningPubKey, TxnSignature, Signers: set by signing, which the tools do with the seed.
 * - SponsorSignature: added by signAsSponsor or prepareSponsored, or as the Batch inner placeholder by submitBatch.
 * Fields outside the schema are dropped from the input, so a model that still sends them changes nothing.
 */
export const xrplCommonFieldsSchema = z.object({
  Account: xrplAddressSchema.describe('Sending account'),
  TransactionType: z.string(),
  Flags: z.number().optional(),
  AccountTxnID: z.string().optional().describe("Hash the account's previous transaction must match"),
  Delegate: xrplAddressSchema.optional().describe('Account sending on behalf of Account'),
  Sponsor: xrplAddressSchema.optional().describe('XLS-68 sponsor; must sign too (signAsSponsor, prepareSponsored)'),
  SponsorFlags: z.number().int().min(1).max(3).optional().describe('With Sponsor: 1 fee, 2 reserve, 3 both'),
  SourceTag: z.number().optional(),
  TicketSequence: z.number().optional().describe('Ticket to use in place of Sequence'),
  Memos: xrplMemosSchema.optional(),
})

export type XrplCommonFields = z.infer<typeof xrplCommonFieldsSchema>
