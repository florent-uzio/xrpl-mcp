import { Batch, BatchFlags, combineBatchSigners, decode, GlobalFlags, signMultiBatch, SponsorFlags, Wallet } from 'xrpl'
import { assertSeedAllowed, autofill, getXrplClient } from '../../../helpers'
import { useTransactionToolFactory } from '../factory'
import { xrplBatchSchema } from './batch.types'

const { createTransactionTool } = useTransactionToolFactory({
  inputSchema: xrplBatchSchema,
})

const MODE_FLAGS = [
  BatchFlags.tfAllOrNothing,
  BatchFlags.tfOnlyOne,
  BatchFlags.tfUntilFailure,
  BatchFlags.tfIndependent,
]

export const submitBatchTool = createTransactionTool<Batch>({
  toolId: 'submitBatch',
  description: `Submit a Batch transaction: 2-8 inner transactions executed atomically per the chosen mode. Requires the Batch amendment.

Flags must be exactly ONE mode: tfAllOrNothing 65536 (all succeed or none apply), tfOnlyOne 131072 (apply the first success only), tfUntilFailure 262144 (apply in order until the first failure), tfIndependent 524288 (apply each regardless of failures).

Confidential MPT inners (ConfidentialMPTConvert, ConvertBack, Send, Clawback): their ZK proofs and ciphertexts cannot be made here. If any RawTransaction is confidential, first call prepareConfidentialBatch and pass the Batch it returns unchanged (keep every Sequence); a hand-built confidential inner fails.

RawTransactions: inner transactions with their normal fields (currency codes are hex-encoded automatically). tfInnerBatchTxn is added automatically; Fee, signing fields and Sequence are autofilled. Do not set Fee, SigningPubKey, TxnSignature or Signers on inner transactions. Nested Batch is not allowed. LastLedgerSequence is allowed on inner transactions.

Sponsored inner transactions (XLS-68): set Sponsor and SponsorFlags on the inner transaction; the SponsorSignature placeholder is added automatically. Only SponsorFlags 2 (spfSponsorReserve) is allowed: spfSponsorFee (1 or 3) is rejected inside a Batch.

Multi-account: inner accounts other than the outer Account must sign, and so must the Sponsor of any sponsored inner transaction (without its signature: temBAD_SIGNER). On testnet/devnet pass their seeds in innerSeeds and the BatchSigners are created automatically. On mainnet, sign the whole Batch elsewhere and submit it with submitSignedBlob.

Errors: temINVALID_FLAG (zero or several modes), temARRAY_EMPTY/temARRAY_TOO_LARGE, temINVALID_INNER_BATCH, tefBAD_AUTH (missing BatchSigners).`,
  buildTransaction: ({ RawTransactions, innerSeeds: _innerSeeds, ...batch }) => {
    return {
      ...batch,
      RawTransactions: RawTransactions.map(({ RawTransaction }) => ({
        RawTransaction: {
          ...RawTransaction,
          // An inner transaction carries the empty SponsorSignature placeholder: the Sponsor signs the Batch instead
          ...(RawTransaction.Sponsor !== undefined && RawTransaction.SponsorSignature === undefined
            ? { SponsorSignature: { SigningPubKey: '' } }
            : {}),
          Flags: ((RawTransaction.Flags as number | undefined) ?? 0) | GlobalFlags.tfInnerBatchTxn,
        },
      })),
    } as Batch
  },
  validateTransaction: batch => {
    const modes = MODE_FLAGS.filter(flag => ((batch.Flags as number | undefined) ?? 0) & flag)

    if (modes.length !== 1) {
      throw new Error(
        'Flags must set exactly one Batch mode: tfAllOrNothing, tfOnlyOne, tfUntilFailure or tfIndependent',
      )
    }

    if (batch.RawTransactions.some(({ RawTransaction }) => RawTransaction.TransactionType === 'Batch')) {
      throw new Error('Nested Batch transactions are not allowed')
    }

    batch.RawTransactions.forEach(({ RawTransaction }, index) => {
      const sponsorFlags = (RawTransaction as { SponsorFlags?: number }).SponsorFlags ?? 0

      if (sponsorFlags & SponsorFlags.spfSponsorFee) {
        throw new Error(
          `RawTransactions[${index}]: spfSponsorFee is not allowed on inner Batch transactions: use SponsorFlags 2 (spfSponsorReserve)`,
        )
      }
    })
  },
  prepareTransaction: async ({ txn, input, network }) => {
    if (input.innerSeeds?.length) assertSeedAllowed(network)

    const innerWallets = (input.innerSeeds ?? []).map(seed => Wallet.fromSeed(seed))
    const signers = innerWallets.filter(wallet => wallet.classicAddress !== txn.Account)

    // Without the Sponsor's signature rippled returns temBAD_SIGNER: fail here with a clear message instead
    const signedAccounts = new Set([
      ...innerWallets.map(wallet => wallet.classicAddress),
      ...(txn.BatchSigners ?? []).map(({ BatchSigner }) => BatchSigner.Account),
    ])
    const missing = new Set(
      txn.RawTransactions.map(({ RawTransaction }) => (RawTransaction as { Sponsor?: string }).Sponsor).filter(
        (sponsor): sponsor is string =>
          sponsor !== undefined && sponsor !== txn.Account && !signedAccounts.has(sponsor),
      ),
    )

    if (missing.size > 0) {
      throw new Error(
        `The Sponsor of an inner transaction must sign the Batch (temBAD_SIGNER otherwise): add its seed to innerSeeds or its BatchSigners entry for ${[...missing].join(', ')}`,
      )
    }

    if (signers.length === 0) {
      return txn
    }

    // Sequences and fees must be filled before signing because the signature covers the inner transaction hashes
    const client = await getXrplClient(network)
    const prepared = await autofill(client, txn, signers.length)

    const signedCopies = signers.map(wallet => {
      const copy = structuredClone(prepared)
      signMultiBatch(wallet, copy)
      return copy
    })

    return decode(combineBatchSigners(signedCopies)) as unknown as Batch
  },
})
