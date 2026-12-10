import { createTool } from '@mastra/core/tools'
import { Client } from 'xrpl'
import { z } from 'zod'
import { autofill, getXrplClient, networkSchema } from '../../../helpers'
import { encodeCurrencyCodesDeep } from '../shared/asset'
import { asTransaction, assertSponsorable, xrplSponsoredTxnSchema } from './sponsored.types'
import { NETWORK_READ } from '../../annotations'

const DEFAULT_EXPIRY_LEDGERS = 200

type PrepareParams = {
  txn: z.infer<typeof xrplSponsoredTxnSchema>
  sponsorSignersCount?: number
  expiryLedgers?: number
}

/**
 * Autofills an unsigned sponsored transaction for two parties who sign on their own machines. The expiry is longer
 * than autofill's ~20 ledgers so the blob survives the handoff.
 */
export const prepareSponsored = async (client: Client, { txn, sponsorSignersCount, expiryLedgers }: PrepareParams) => {
  assertSponsorable(txn)

  const tx = encodeCurrencyCodesDeep({ ...txn })
  if (tx.LastLedgerSequence === undefined) {
    tx.LastLedgerSequence = (await client.getLedgerIndex()) + (expiryLedgers ?? DEFAULT_EXPIRY_LEDGERS)
  }

  return autofill(client, asTransaction(tx), undefined, sponsorSignersCount)
}

export const prepareSponsoredTool = createTool({
  id: 'prepareSponsored',
  mcp: { annotations: NETWORK_READ },
  description: `Autofill a sponsored transaction (XLS-68) and return it unsigned, for Account and its Sponsor to sign on their own machines. Read-only: no seed, nothing is signed or submitted. Works on every network, mainnet included.

On testnet/devnet with both seeds, use signAsSponsor instead.

A Sponsor pays the fee (SponsorFlags 1), the reserve of what the transaction creates (2), or both (3), instead of Account.

Input:
- network: websocket URL
- txn: the transaction, with the fields of its submit* tool (e.g. a Payment), plus Account, Sponsor and SponsorFlags. Do not set SponsorSignature. Set TicketSequence to use a Ticket.
- sponsorSignersCount: number of signers when the Sponsor multi-signs, so the Fee covers them. Default 0.
- expiryLedgers: ledgers until the transaction expires (default 200, about 10 minutes). Ignored when txn.LastLedgerSequence is set.

Output: the unsigned transaction with Fee, Sequence and LastLedgerSequence set. Keep every field unchanged, then:
1. Account signs it (xrpl.js: wallet.sign(txn)) and sends the tx_blob to the Sponsor
2. The Sponsor adds the SponsorSignature (xrpl.js: signAsSponsor(wallet, tx_blob)). A normal signature is rejected. A multisigning Sponsor uses signAsSponsor(wallet, tx_blob, { multisign: true }) per signer, merged with combineSponsorSigners([...blobs])
3. Either party submits the final tx_blob with submitSignedBlob before LastLedgerSequence

The Sponsor must have the XRP for the fee and/or reserve it covers. If Account sends any other transaction in between, the Sequence is used up (tefPAST_SEQ): use a Ticket (TicketSequence) to avoid this. If Account multi-signs, add one base fee per Account signer to Fee before anyone signs.`,
  inputSchema: z.object({
    network: networkSchema,
    txn: xrplSponsoredTxnSchema,
    sponsorSignersCount: z
      .number()
      .int()
      .min(1)
      .max(32)
      .optional()
      .describe('Number of signers when the Sponsor multi-signs. Omit for a single signature'),
    expiryLedgers: z
      .number()
      .int()
      .min(1)
      .max(10000)
      .optional()
      .describe('Ledgers until the transaction expires. Default 200 (about 10 minutes)'),
  }),
  outputSchema: z.object({
    txn: z.looseObject({}).describe('Unsigned transaction with Fee, Sequence and LastLedgerSequence set'),
  }),
  execute: async ({ network, ...params }) => {
    const client = await getXrplClient(network)
    const txn = await prepareSponsored(client, params)
    return { txn: txn as unknown as Record<string, unknown> }
  },
})
