import { z } from 'zod'
import { xrplAddressSchema } from '../../../helpers'
import { xrplCommonFieldsSchema } from '../shared/common-fields'
import { xrplAssetAmountSchema } from '../shared/asset'
import { xrplHash256Schema } from '../shared/transaction-fields'

// XRPL Payment Transaction Fields schema
// Reference: https://xrpl.org/docs/references/protocol/transactions/types/payment

// Amount-like fields: XRP in drops, a token or an MPT
const xrplAnyAmountSchema = xrplAssetAmountSchema

// Payment path step (account, currency, issuer)
export const xrplPathStepSchema = z.object({
  account: z.string().optional().describe('Intermediary account in the path'),
  currency: z.string().optional().describe('Currency code for a step'),
  issuer: z.string().optional().describe('Issuer account for a step'),
})

// Path set: array of path arrays
export const xrplPathSetSchema = z
  .array(z.array(xrplPathStepSchema))
  .describe('Array of payment paths (each path is an array of path steps)')

// Payment-specific fields (to be merged with common fields)
export const xrplPaymentFieldsSchema = z.object({
  // API v1: Amount required (alias to DeliverMax). API v2: DeliverMax required.
  Amount: xrplAnyAmountSchema.optional().describe('Amount to deliver (API v1). Provide Amount or DeliverMax, not both'),
  DeliverMax: xrplAnyAmountSchema
    .optional()
    .describe('Maximum amount to deliver (API v2). Provide Amount or DeliverMax, not both'),

  DeliverMin: xrplAnyAmountSchema
    .optional()
    .describe('Minimum amount destination should receive (only for partial payments)'),

  Destination: xrplAddressSchema.describe('The account receiving the payment (r-address)'),

  DestinationTag: z.number().optional().describe('Arbitrary tag identifying the reason/recipient'),

  DomainID: z.string().optional().describe('Permissioned domain ID for cross-currency payments'),

  InvoiceID: xrplHash256Schema.optional().describe('Arbitrary 256-bit hex value identifying this payment'),

  Paths: xrplPathSetSchema.optional().describe('Payment paths (omit for direct/XRP payments)'),

  SendMax: xrplAnyAmountSchema.optional().describe('Maximum amount to spend (source currency)'),

  CredentialIDs: z.array(z.string()).optional().describe('Ledger entry IDs of Credential entries to authorize deposit'),
})

export const xrplPaymentSchema = xrplCommonFieldsSchema
  .merge(xrplPaymentFieldsSchema)
  .extend({ TransactionType: z.literal('Payment') })

export type XrplPaymentFields = z.infer<typeof xrplPaymentFieldsSchema>
export type XrplPayment = z.infer<typeof xrplPaymentSchema>
