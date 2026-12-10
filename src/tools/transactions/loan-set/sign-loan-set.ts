import { createTool } from '@mastra/core/tools'
import {
  Client,
  combineLoanSetCounterpartySigners,
  hashes,
  LoanSet,
  multisign,
  signLoanSetByCounterparty,
  Wallet,
} from 'xrpl'
import { z } from 'zod'
import { assertSeedAllowed, autofill, getXrplClient, networkSchema } from '../../../helpers'
import { xrplLoanSetSchema } from './loan-set.types'
import { NETWORK_READ } from '../../annotations'

/** One signing key, or the keys of a signer list (each seed is the seed of a signer's account). */
type SignerSeeds = { seed?: string; signerSeeds?: string[] }

type SignParams = SignerSeeds & {
  txn: z.infer<typeof xrplLoanSetSchema>
  counterpartySeed?: string
  counterpartySignerSeeds?: string[]
}

const signerWallets = (seeds: string[], who: string) => {
  const wallets = seeds.map(s => Wallet.fromSeed(s))
  if (new Set(wallets.map(w => w.classicAddress)).size !== wallets.length) {
    throw new Error(`${who} lists the same signer twice`)
  }
  return wallets
}

/**
 * Autofills a LoanSet, signs it as Account (one seed, or a signer list's seeds), then adds the
 * CounterpartySignature (made with the LoanSet counterparty signing prefix; also one seed or a signer list).
 * The autofilled Fee covers the counterparty's signers; Account's own signers are added through `signersCount`.
 */
export const signLoanSet = async (
  client: Client,
  { txn, seed, signerSeeds, counterpartySeed, counterpartySignerSeeds }: SignParams,
) => {
  if (!!seed === !!signerSeeds?.length) {
    throw new Error('Give either seed or signerSeeds for Account')
  }
  if (!!counterpartySeed === !!counterpartySignerSeeds?.length) {
    throw new Error('Give either counterpartySeed or counterpartySignerSeeds for Counterparty')
  }
  if (!txn.Counterparty) {
    throw new Error('Counterparty is required: the other party of the loan')
  }

  if (seed && Wallet.fromSeed(seed).classicAddress !== txn.Account) {
    throw new Error(`The seed is for ${Wallet.fromSeed(seed).classicAddress}, not for Account ${txn.Account}`)
  }
  if (counterpartySeed && Wallet.fromSeed(counterpartySeed).classicAddress !== txn.Counterparty) {
    throw new Error(
      `The counterpartySeed is for ${Wallet.fromSeed(counterpartySeed).classicAddress}, not for Counterparty ${txn.Counterparty}`,
    )
  }
  const accountSigners = signerSeeds ? signerWallets(signerSeeds, 'signerSeeds') : undefined
  const counterpartySigners = counterpartySignerSeeds
    ? signerWallets(counterpartySignerSeeds, 'counterpartySignerSeeds')
    : undefined

  const prepared = await autofill(client, txn as LoanSet, accountSigners?.length)
  const first = accountSigners
    ? multisign(accountSigners.map(w => w.sign(prepared, true).tx_blob))
    : Wallet.fromSeed(seed!).sign(prepared).tx_blob

  const { tx, tx_blob } = counterpartySigners
    ? combineLoanSetCounterpartySigners(
        counterpartySigners.map(w => signLoanSetByCounterparty(w, first, { multisign: true }).tx_blob),
      )
    : signLoanSetByCounterparty(Wallet.fromSeed(counterpartySeed!), first)
  return { tx, tx_blob, hash: hashes.hashSignedTx(tx_blob) }
}

export const signLoanSetTool = createTool({
  id: 'signLoanSet',
  mcp: { annotations: NETWORK_READ },
  description: `Sign a LoanSet as both parties (testnet/devnet only) and return the signed blob. Nothing is submitted.

A LoanSet needs two signatures: Account (broker owner or borrower) signs normally, and Counterparty adds a CounterpartySignature made with a dedicated signing prefix. submitLoanSet cannot make the second one, so use this tool to create a loan, then pass tx_blob to submitSignedBlob.

Input:
- network: websocket URL of a test network (seeds are refused on mainnet)
- txn: the LoanSet terms (same fields as submitLoanSet), with Account and Counterparty set. Do not set CounterpartySignature.
- seed: seed of Account. Or, if Account has a signer list, signerSeeds: the seeds of enough signers to reach the quorum (each seed belongs to the signer's own account). Give one of the two.
- counterpartySeed: seed of Counterparty. Or counterpartySignerSeeds for a Counterparty with a signer list. Give one of the two.

Output: the signed transaction, tx_blob and hash. Submit tx_blob with submitSignedBlob right away: LastLedgerSequence is set about 20 ledgers (~1 minute) ahead, after which the blob expires (tefMAX_LEDGER).

On mainnet, use prepareLoanSet: it returns the unsigned LoanSet for each party to sign outside this server, then the fully signed blob is submitted with submitSignedBlob.

The seeds are secrets: never repeat them.`,
  inputSchema: z.object({
    network: networkSchema.describe('Test network websocket URL, e.g. "wss://s.devnet.rippletest.net:51233"'),
    txn: xrplLoanSetSchema.describe('LoanSet terms, with Account and Counterparty set'),
    seed: z.string().optional().describe('SECRET: seed of Account, testnet/devnet only. Or use signerSeeds'),
    signerSeeds: z
      .array(z.string())
      .min(1)
      .optional()
      .describe("SECRET: seeds of the signers of Account's signer list (multisign), testnet/devnet only"),
    counterpartySeed: z
      .string()
      .optional()
      .describe('SECRET: seed of Counterparty, testnet/devnet only. Or use counterpartySignerSeeds'),
    counterpartySignerSeeds: z
      .array(z.string())
      .min(1)
      .optional()
      .describe("SECRET: seeds of the signers of Counterparty's signer list (multisign), testnet/devnet only"),
  }),
  outputSchema: z.object({
    txn: z.looseObject({}).describe('Signed LoanSet, with TxnSignature and CounterpartySignature'),
    tx_blob: z.string().describe('Signed blob, ready for submitSignedBlob'),
    hash: z.string().describe('Transaction hash'),
  }),
  execute: async ({ network, ...params }) => {
    // Before any connection: a seed must never reach a node that is not a test network
    assertSeedAllowed(network)
    const client = await getXrplClient(network)
    const { tx, tx_blob, hash } = await signLoanSet(client, params)
    return { txn: tx as unknown as Record<string, unknown>, tx_blob, hash }
  },
})
