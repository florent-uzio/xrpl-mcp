import { z } from 'zod'
import { xrplAddressSchema } from '../../../helpers'

// XRPL Common Transaction Fields schema
// Reference: https://xrpl.org/docs/references/protocol/transactions/common-fields

// Memo inner object schema
export const xrplMemoSchema = z.object({
  MemoData: z.string().optional().describe('Arbitrary hex value; conventionally the memo content'),
  MemoFormat: z.string().optional().describe('Hex value; conventionally indicates encoding (e.g., MIME type)'),
  MemoType: z.string().optional().describe('Hex value; conventionally a unique relation that defines the memo format'),
})

// Memo wrapper schema
export const xrplMemosSchema = z
  .array(
    z.object({
      Memo: xrplMemoSchema,
    }),
  )
  .describe('Additional arbitrary information attached to this transaction')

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
  Account: xrplAddressSchema.describe('The account that initiated the transaction (r-address)'),
  TransactionType: z.string().describe('The type of transaction (e.g., Payment, TrustSet, OfferCreate, etc.)'),
  Flags: z.number().optional().describe('Bit-flags that affect how the transaction should behave'),
  AccountTxnID: z
    .string()
    .optional()
    .describe('Hash requiring the previous transaction of the sending account to match'),
  Delegate: xrplAddressSchema.optional().describe('Delegate account sending the transaction on behalf of Account'),
  Sponsor: xrplAddressSchema
    .optional()
    .describe(
      'Sponsor account (XLS-68) that pays the fee and/or the reserve of this transaction instead of Account. The sponsor must sign too: use signAsSponsor or prepareSponsored',
    ),
  SponsorFlags: z
    .number()
    .int()
    .min(1)
    .max(3)
    .optional()
    .describe('Required with Sponsor: 1 (spfSponsorFee) sponsors the fee, 2 (spfSponsorReserve) the reserve, 3 both'),
  SourceTag: z.number().optional().describe('Arbitrary integer used to identify a payment reason or sender'),
  TicketSequence: z.number().optional().describe('Sequence number of the Ticket to use in place of Sequence'),
  Memos: xrplMemosSchema.optional(),
})

export type XrplCommonFields = z.infer<typeof xrplCommonFieldsSchema>
