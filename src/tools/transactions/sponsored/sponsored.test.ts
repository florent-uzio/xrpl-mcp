import { Client, decode, ECDSA, Wallet } from 'xrpl'
import { describe, expect, it, vi } from 'vitest'
import { prepareSponsored } from './prepare-sponsored'
import { signAsSponsorTool, signSponsored } from './sign-as-sponsor'

const account = Wallet.generate(ECDSA.secp256k1)
const sponsor = Wallet.generate(ECDSA.secp256k1)
const dest = Wallet.generate(ECDSA.secp256k1)

const txn = {
  TransactionType: 'Payment',
  Account: account.classicAddress,
  Destination: dest.classicAddress,
  Amount: '1000000',
  Sponsor: sponsor.classicAddress,
  SponsorFlags: 1,
}

const autofillSpy = vi.fn(async (tx: object) => ({ ...tx, Fee: '12', Sequence: 7, LastLedgerSequence: 30 }))
const client = { autofill: autofillSpy, getLedgerIndex: async () => 100 } as unknown as Client

describe('signSponsored', () => {
  it('signs as Account and adds the SponsorSignature', async () => {
    const { tx, tx_blob, hash } = await signSponsored(client, { txn, seed: account.seed!, sponsorSeed: sponsor.seed! })

    expect(tx).toMatchObject({ SigningPubKey: account.publicKey, Sponsor: sponsor.classicAddress, SponsorFlags: 1 })
    expect(tx.SponsorSignature?.SigningPubKey).toBe(sponsor.publicKey)
    expect(tx.SponsorSignature?.TxnSignature).toBeTruthy()
    expect(decode(tx_blob)).toMatchObject({ SponsorSignature: tx.SponsorSignature })
    expect(hash).toMatch(/^[0-9A-F]{64}$/)
  })

  it('rejects a sponsor seed that does not match Sponsor', async () => {
    await expect(signSponsored(client, { txn, seed: account.seed!, sponsorSeed: dest.seed! })).rejects.toThrow(
      'not for Sponsor',
    )
  })

  it('rejects a seed that does not match Account', async () => {
    await expect(signSponsored(client, { txn, seed: dest.seed!, sponsorSeed: sponsor.seed! })).rejects.toThrow(
      'not for Account',
    )
  })

  it('rejects self-sponsorship and a preset SponsorSignature', async () => {
    await expect(
      signSponsored(client, { txn: { ...txn, Sponsor: txn.Account }, seed: account.seed!, sponsorSeed: account.seed! }),
    ).rejects.toThrow('self-sponsorship')
    await expect(
      signSponsored(client, {
        txn: { ...txn, SponsorSignature: { SigningPubKey: '' } },
        seed: account.seed!,
        sponsorSeed: sponsor.seed!,
      }),
    ).rejects.toThrow('SponsorSignature must not be set')
  })
})

describe('signAsSponsorTool', () => {
  it('refuses seeds on mainnet', async () => {
    await expect(
      signAsSponsorTool.execute!(
        { network: 'wss://xrplcluster.com/', txn, seed: account.seed!, sponsorSeed: sponsor.seed! },
        {} as never,
      ),
    ).rejects.toThrow('not a known test network')
  })
})

describe('xrpl validation', () => {
  it('rejects reserve sponsorship on an OfferCancel (creates no ledger object), before any network call', async () => {
    const spy = vi.fn()
    const noNetwork = { autofill: spy, getLedgerIndex: spy } as unknown as Client
    const bad = { ...txn, TransactionType: 'OfferCancel', OfferSequence: 1, SponsorFlags: 2 }
    await expect(prepareSponsored(noNetwork, { txn: bad })).rejects.toThrow()
    expect(spy).not.toHaveBeenCalled()
  })
})

describe('prepareSponsored', () => {
  it('returns the unsigned transaction with an expiry and no signature', async () => {
    const prepared = await prepareSponsored(client, { txn })
    expect(prepared).toMatchObject({ ...txn, Fee: '12', Sequence: 7 })
    expect(prepared).not.toHaveProperty('TxnSignature')
    expect(autofillSpy).toHaveBeenLastCalledWith(expect.objectContaining({ LastLedgerSequence: 300 }), undefined)
  })

  it('passes the sponsor signer count to autofill', async () => {
    await prepareSponsored(client, { txn, sponsorSignersCount: 3 })
    expect(autofillSpy).toHaveBeenLastCalledWith(expect.anything(), undefined, 3)
  })

  it('rejects a preset SponsorSignature', async () => {
    await expect(
      prepareSponsored(client, { txn: { ...txn, SponsorSignature: { SigningPubKey: '' } } }),
    ).rejects.toThrow('SponsorSignature must not be set')
  })
})
