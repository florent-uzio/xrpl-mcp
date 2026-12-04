import { BatchFlags, ECDSA, SponsorFlags, Wallet } from 'xrpl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getXrplClient } from '../../../helpers'
import * as tools from '../../index'
import { SEED, TESTNET } from '../test-helpers'

vi.mock('../../../helpers', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../helpers')>()),
  getXrplClient: vi.fn(),
}))

const account = Wallet.fromSeed(SEED)
const other = Wallet.generate(ECDSA.secp256k1)
const sponsor = Wallet.generate(ECDSA.secp256k1)
const dest = Wallet.generate(ECDSA.secp256k1)

const payment = (fields: object = {}) => ({
  RawTransaction: {
    TransactionType: 'Payment',
    Account: account.classicAddress,
    Destination: dest.classicAddress,
    Amount: '1000000',
    ...fields,
  },
})

const batch = (inners: object[], fields: object = {}) => ({
  TransactionType: 'Batch',
  Account: account.classicAddress,
  Flags: BatchFlags.tfAllOrNothing,
  RawTransactions: inners,
  ...fields,
})

// Own fake client: the shared one does not fill Sequence, which signing the Batch needs
const submitted: Record<string, unknown>[] = []

beforeEach(() => {
  submitted.length = 0
  vi.mocked(getXrplClient).mockResolvedValue({
    url: TESTNET,
    autofill: async (tx: object) => ({ ...tx, Fee: '12', Sequence: 5 }),
    submitAndWait: async (tx: Record<string, unknown>) => {
      submitted.push(tx)
      return { result: { hash: 'HASH', validated: true, meta: { TransactionResult: 'tesSUCCESS' } } }
    },
  } as never)
})

type Executable = { execute: (input: unknown, context: unknown) => Promise<unknown> }

const run = async (_tool: string, txn: object, network = TESTNET) => {
  submitted.length = 0
  await (tools.submitBatchTool as unknown as Executable).execute({ network, seed: SEED, txn }, {})
  return { tx: submitted[0] }
}

describe('submitBatch with sponsored inner transactions', () => {
  it('adds the SponsorSignature placeholder to a sponsored inner transaction', async () => {
    const { tx } = await run(
      'submitBatchTool',
      batch([payment({ Sponsor: sponsor.classicAddress, SponsorFlags: SponsorFlags.spfSponsorReserve }), payment()], {
        innerSeeds: [sponsor.seed],
      }),
    )
    const inner = (tx!.RawTransactions as { RawTransaction: Record<string, unknown> }[])[0].RawTransaction
    expect(inner.SponsorSignature).toEqual({ SigningPubKey: '' })
  })

  it('requires the Sponsor of an inner transaction as a BatchSigner', async () => {
    const { tx } = await run(
      'submitBatchTool',
      batch([payment({ Sponsor: sponsor.classicAddress, SponsorFlags: SponsorFlags.spfSponsorReserve }), payment()], {
        innerSeeds: [sponsor.seed],
      }),
    )
    const signers = tx!.BatchSigners as { BatchSigner: { Account: string } }[]
    expect(signers.map(s => s.BatchSigner.Account)).toEqual([sponsor.classicAddress])
  })

  it('signs both an inner account and the Sponsor', async () => {
    const { tx } = await run(
      'submitBatchTool',
      batch(
        [
          payment({ Sponsor: sponsor.classicAddress, SponsorFlags: SponsorFlags.spfSponsorReserve }),
          payment({ Account: other.classicAddress }),
        ],
        { innerSeeds: [other.seed, sponsor.seed] },
      ),
    )
    const signers = (tx!.BatchSigners as { BatchSigner: { Account: string } }[]).map(s => s.BatchSigner.Account)
    expect(signers.sort()).toEqual([other.classicAddress, sponsor.classicAddress].sort())
  })

  it('rejects a Batch whose inner Sponsor has no seed and no BatchSigner', async () => {
    await expect(
      run(
        'submitBatchTool',
        batch([payment({ Sponsor: sponsor.classicAddress, SponsorFlags: SponsorFlags.spfSponsorReserve }), payment()]),
      ),
    ).rejects.toThrow(sponsor.classicAddress)
  })

  it('accepts an inner Sponsor that is already a BatchSigner', async () => {
    const signer = {
      BatchSigner: { Account: sponsor.classicAddress, SigningPubKey: sponsor.publicKey, TxnSignature: 'AA' },
    }
    const { tx } = await run(
      'submitBatchTool',
      batch([payment({ Sponsor: sponsor.classicAddress, SponsorFlags: SponsorFlags.spfSponsorReserve }), payment()], {
        BatchSigners: [signer],
      }),
    )
    expect(tx).toBeDefined()
  })

  it('rejects spfSponsorFee on an inner transaction', async () => {
    await expect(
      run(
        'submitBatchTool',
        batch([payment({ Sponsor: sponsor.classicAddress, SponsorFlags: SponsorFlags.spfSponsorFee }), payment()]),
      ),
    ).rejects.toThrow('spfSponsorFee')
  })

  it('refuses a sponsor seed outside test networks before connecting', async () => {
    vi.mocked(getXrplClient).mockClear()
    const txn = batch([payment({ Sponsor: sponsor.classicAddress, SponsorFlags: 2 }), payment()], {
      innerSeeds: [sponsor.seed],
    })
    await expect(run('submitBatchTool', txn, 'wss://xrplcluster.com/')).rejects.toThrow(/seed/i)
    expect(getXrplClient).not.toHaveBeenCalled()
  })
})

describe('submitBatch with LastLedgerSequence in inner transactions', () => {
  it('accepts LastLedgerSequence on an inner transaction', async () => {
    const { tx } = await run('submitBatchTool', batch([payment({ LastLedgerSequence: 123 }), payment()]))
    const inner = (tx!.RawTransactions as { RawTransaction: Record<string, unknown> }[])[0].RawTransaction
    expect(inner.LastLedgerSequence).toBe(123)
  })
})
