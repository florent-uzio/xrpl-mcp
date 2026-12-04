import { SubmittableTransaction, validate } from 'xrpl'
import { z } from 'zod'
import { xrplAddressSchema } from '../../../helpers'

/**
 * Any transaction that a Sponsor pays for (XLS-68): its own fields are those of the submit* tool of its type,
 * so they are not listed again here.
 */
export const xrplSponsoredTxnSchema = z.looseObject({
  Account: xrplAddressSchema.describe('The account that sends the transaction (the sponsored account)'),
  TransactionType: z.string().describe('Any transaction type, e.g. "Payment"'),
  Sponsor: xrplAddressSchema.describe('The sponsor account that pays the fee and/or the reserve'),
  SponsorFlags: z
    .number()
    .int()
    .min(1)
    .max(3)
    .describe(
      '1 (spfSponsorFee): the sponsor pays the fee. 2 (spfSponsorReserve): the sponsor covers the reserve. 3: both',
    ),
})

export type XrplSponsoredTxn = z.infer<typeof xrplSponsoredTxnSchema>

/** Checks that stay the same for every sponsored transaction, before anything is signed. */
export const assertSponsorable = (txn: XrplSponsoredTxn) => {
  if (txn.Sponsor === txn.Account) {
    throw new Error('Sponsor must differ from Account: self-sponsorship is not allowed')
  }
  if ('SponsorSignature' in txn && txn.SponsorSignature !== undefined) {
    throw new Error('SponsorSignature must not be set: the sponsor adds it after Account signs')
  }
  validateSponsored(txn)
}

/** xrpl.js's own validation (flags per transaction type, Delegate and Batch rules), run before any network call. */
export const validateSponsored = (txn: XrplSponsoredTxn) => validate(txn as unknown as Record<string, unknown>)

export const asTransaction = (txn: XrplSponsoredTxn) => txn as unknown as SubmittableTransaction
