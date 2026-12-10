import { createTool } from '@mastra/core/tools'
import { Client, hashes, signAsSponsor, Wallet } from 'xrpl'
import { z } from 'zod'
import { assertSeedAllowed, autofill, getXrplClient, networkSchema } from '../../../helpers'
import { encodeCurrencyCodesDeep } from '../shared/asset'
import { asTransaction, assertSponsorable, xrplSponsoredTxnSchema } from './sponsored.types'
import { NETWORK_READ } from '../../annotations'

type SignParams = {
  txn: z.infer<typeof xrplSponsoredTxnSchema>
  seed: string
  sponsorSeed: string
}

/** Autofills a sponsored transaction, signs it as Account, then adds the SponsorSignature. */
export const signSponsored = async (client: Client, { txn, seed, sponsorSeed }: SignParams) => {
  assertSponsorable(txn)
  const account = Wallet.fromSeed(seed)
  const sponsor = Wallet.fromSeed(sponsorSeed)
  if (account.classicAddress !== txn.Account) {
    throw new Error(`The seed is for ${account.classicAddress}, not for Account ${txn.Account}`)
  }
  if (sponsor.classicAddress !== txn.Sponsor) {
    throw new Error(`The sponsorSeed is for ${sponsor.classicAddress}, not for Sponsor ${txn.Sponsor}`)
  }

  const prepared = await autofill(client, asTransaction(encodeCurrencyCodesDeep(txn)))
  const { tx, tx_blob } = signAsSponsor(sponsor, account.sign(prepared).tx_blob)
  return { tx, tx_blob, hash: hashes.hashSignedTx(tx_blob) }
}

export const signAsSponsorTool = createTool({
  id: 'signAsSponsor',
  mcp: { annotations: NETWORK_READ },
  description: `Sign a sponsored transaction (XLS-68) as both the account and its sponsor (testnet/devnet only) and return the signed blob. Nothing is submitted.

A Sponsor pays the transaction fee (SponsorFlags 1), the reserve of what the transaction creates (2), or both (3), instead of Account. Account signs normally and the Sponsor adds a SponsorSignature made with a dedicated signing prefix. The submit* tools cannot make the second one, so use this tool, then pass tx_blob to submitSignedBlob.

Input:
- network: websocket URL of a test network (seeds are refused on mainnet)
- txn: the transaction, with the fields of its submit* tool (e.g. a Payment), plus Account, Sponsor and SponsorFlags. Do not set SponsorSignature.
- seed: seed of Account
- sponsorSeed: seed of Sponsor

Output: the signed transaction, tx_blob and hash. Submit tx_blob with submitSignedBlob right away: LastLedgerSequence is set about 20 ledgers (~1 minute) ahead, after which the blob expires (tefMAX_LEDGER).

Fee and reserve: with flag 1 the Sponsor's balance is charged the fee; with flag 2 the Sponsor's reserve is raised for the created ledger objects (and Account's is not). The Sponsor must have the XRP for it.

On mainnet, use prepareSponsored: each party signs outside this server.

The seeds are secrets: never repeat them.`,
  inputSchema: z.object({
    network: networkSchema.describe('Test network websocket URL, e.g. "wss://s.devnet.rippletest.net:51233"'),
    txn: xrplSponsoredTxnSchema,
    seed: z.string().describe('SECRET: seed of Account, testnet/devnet only'),
    sponsorSeed: z.string().describe('SECRET: seed of Sponsor, testnet/devnet only'),
  }),
  outputSchema: z.object({
    txn: z.looseObject({}).describe('Signed transaction, with TxnSignature and SponsorSignature'),
    tx_blob: z.string().describe('Signed blob, ready for submitSignedBlob'),
    hash: z.string().describe('Transaction hash'),
  }),
  execute: async ({ network, ...params }) => {
    // Before any connection: a seed must never reach a node that is not a test network
    assertSeedAllowed(network)
    const client = await getXrplClient(network)
    const { tx, tx_blob, hash } = await signSponsored(client, params)
    return { txn: tx as unknown as Record<string, unknown>, tx_blob, hash }
  },
})
