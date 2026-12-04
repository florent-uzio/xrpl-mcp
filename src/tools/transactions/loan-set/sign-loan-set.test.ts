import { Client, decode, ECDSA, Wallet } from 'xrpl'
import { describe, expect, it, vi } from 'vitest'
import { signLoanSet, signLoanSetTool } from './sign-loan-set'

const broker = Wallet.generate(ECDSA.secp256k1)
const borrower = Wallet.generate(ECDSA.secp256k1)

const txn = {
  TransactionType: 'LoanSet' as const,
  Account: broker.classicAddress,
  Counterparty: borrower.classicAddress,
  LoanBrokerID: 'A'.repeat(64),
  PrincipalRequested: '100',
}

const client = {
  autofill: async (tx: object) => ({ ...tx, Fee: '24', Sequence: 7, LastLedgerSequence: 30 }),
} as unknown as Client

describe('signLoanSet', () => {
  it('signs as Account and adds the CounterpartySignature', async () => {
    const { tx, tx_blob, hash } = await signLoanSet(client, {
      txn,
      seed: broker.seed!,
      counterpartySeed: borrower.seed!,
    })

    expect(tx).toMatchObject({ SigningPubKey: broker.publicKey, Sequence: 7, LastLedgerSequence: 30 })
    expect(tx.TxnSignature).toBeTruthy()
    expect(tx.CounterpartySignature?.SigningPubKey).toBe(borrower.publicKey)
    expect(tx.CounterpartySignature?.TxnSignature).toBeTruthy()
    expect(decode(tx_blob)).toMatchObject({ CounterpartySignature: tx.CounterpartySignature })
    expect(hash).toMatch(/^[0-9A-F]{64}$/)
  })

  it('rejects a counterparty seed that does not match Counterparty', async () => {
    const other = Wallet.generate(ECDSA.secp256k1)
    await expect(signLoanSet(client, { txn, seed: broker.seed!, counterpartySeed: other.seed! })).rejects.toThrow(
      'not for Counterparty',
    )
  })

  it('rejects a seed that does not match Account', async () => {
    await expect(signLoanSet(client, { txn, seed: borrower.seed!, counterpartySeed: borrower.seed! })).rejects.toThrow(
      'not for Account',
    )
  })
})

describe('signLoanSetTool', () => {
  it('refuses seeds on mainnet', async () => {
    await expect(
      signLoanSetTool.execute!(
        { network: 'wss://xrplcluster.com/', txn, seed: broker.seed!, counterpartySeed: borrower.seed! },
        {} as never,
      ),
    ).rejects.toThrow('not a known test network')
  })
})

describe('signLoanSet with signer lists', () => {
  const s1 = Wallet.generate(ECDSA.secp256k1)
  const s2 = Wallet.generate(ECDSA.secp256k1)
  const c1 = Wallet.generate(ECDSA.secp256k1)
  const c2 = Wallet.generate(ECDSA.secp256k1)

  it('multisigns Account and passes the signer count to autofill', async () => {
    const autofillSpy = vi.fn(async (tx: object) => ({ ...tx, Fee: '60', Sequence: 7, LastLedgerSequence: 30 }))
    const { tx } = await signLoanSet({ autofill: autofillSpy } as unknown as Client, {
      txn,
      signerSeeds: [s1.seed!, s2.seed!],
      counterpartySeed: borrower.seed!,
    })

    expect(autofillSpy).toHaveBeenCalledWith(expect.anything(), 2)
    expect(tx.SigningPubKey).toBe('')
    expect(tx.Signers).toHaveLength(2)
    expect(tx.Signers!.map(s => s.Signer.Account).sort()).toEqual([s1.classicAddress, s2.classicAddress].sort())
    expect(tx.CounterpartySignature?.TxnSignature).toBeTruthy()
  })

  it('multisigns the Counterparty too', async () => {
    const { tx, tx_blob, hash } = await signLoanSet(client, {
      txn,
      seed: broker.seed!,
      counterpartySignerSeeds: [c1.seed!, c2.seed!],
    })

    expect(tx.TxnSignature).toBeTruthy()
    expect(tx.CounterpartySignature?.Signers).toHaveLength(2)
    expect(hash).toMatch(/^[0-9A-F]{64}$/)
    expect(decode(tx_blob)).toMatchObject({ CounterpartySignature: { Signers: expect.any(Array) } })
  })

  it('needs exactly one of seed and signerSeeds', async () => {
    await expect(signLoanSet(client, { txn, counterpartySeed: borrower.seed! })).rejects.toThrow('either seed')
    await expect(
      signLoanSet(client, { txn, seed: broker.seed!, signerSeeds: [s1.seed!], counterpartySeed: borrower.seed! }),
    ).rejects.toThrow('either seed')
    await expect(signLoanSet(client, { txn, seed: broker.seed! })).rejects.toThrow('either counterpartySeed')
  })

  it('rejects a duplicate signer', async () => {
    await expect(
      signLoanSet(client, { txn, signerSeeds: [s1.seed!, s1.seed!], counterpartySeed: borrower.seed! }),
    ).rejects.toThrow('same signer twice')
  })

  it('refuses signer seeds on mainnet before connecting', async () => {
    await expect(
      signLoanSetTool.execute!(
        { network: 'wss://xrplcluster.com/', txn, signerSeeds: [s1.seed!], counterpartySeed: borrower.seed! },
        {} as never,
      ),
    ).rejects.toThrow('not a known test network')
  })
})
