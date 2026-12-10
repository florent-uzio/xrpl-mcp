import z from 'zod'
import { xrplAddressSchema, xrplDecimalValueSchema } from '../../../helpers'

/**
 * Issued currency amount object (tokens only; XRP is a string of drops)
 * Reference: https://xrpl.org/docs/references/protocol/data-types/basic-data-types#specifying-currency-amounts
 */
export const xrplCurrencyAmountSchema = z.object({
  currency: z.string().describe('Token code, e.g. "USD" or "RLUSD" (not "XRP")'),
  value: xrplDecimalValueSchema.describe('Decimal string, e.g. "0.5"'),
  issuer: xrplAddressSchema,
})

/** XRP as a string of drops. Repeated in many schemas, so its description stays short. */
export const xrplDropsSchema = z.string().describe('XRP in drops, e.g. "1000000" = 1 XRP')

/** XRP in drops or a trust line token (no MPT) */
export const xrplXrpOrTokenAmountSchema = z.union([xrplDropsSchema, xrplCurrencyAmountSchema])

/** 256-bit hash as 64 hex characters (ledger entry IDs such as VaultID, LoanBrokerID, LoanID) */
export const xrplHash256Schema = z.string().regex(/^[0-9A-Fa-f]{64}$/, 'Must be a 64-character hex string')

/** Hex-encoded blob (e.g. Data), limited to maxBytes bytes */
export const xrplHexBlobSchema = (maxBytes: number) =>
  z
    .string()
    .regex(/^([0-9A-Fa-f]{2})+$/, 'Must be a non-empty hex string with an even number of characters')
    .max(maxBytes * 2, `Must be ${maxBytes} bytes or less`)
