import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { SubmittableTransaction, Wallet } from 'xrpl'
import { getXrplClient } from '../helpers'
import { rlusdTestnetSetupWorkflow } from './rlusd-testnet-setup-workflow'
import { RLUSD_TESTNET_ISSUER, rlusdTestnetSetupWorkflowSchema } from './rlusd-testnet-setup-workflow.types'

vi.mock('../helpers', async importOriginal => ({
  ...(await importOriginal<typeof import('../helpers')>()),
  getXrplClient: vi.fn(),
}))

const fakeClient = (trustSetResult = 'tesSUCCESS') => ({
  url: 'wss://s.altnet.rippletest.net:51233/',
  fundWallet: vi.fn(async () => ({ wallet: Wallet.generate() })),
  autofill: vi.fn(async (tx: unknown) => tx),
  submitAndWait: vi.fn(async (tx: SubmittableTransaction) => ({
    result: { hash: `${tx.TransactionType}-HASH`, validated: true, meta: { TransactionResult: trustSetResult } },
  })),
})

const inputData = { network: 'wss://s.altnet.rippletest.net:51233/', trustlineLimit: '10000' }

describe('rlusd-testnet-setup workflow', () => {
  it('creates a RLUSD trust line to the testnet issuer and returns addresses only', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'rlusd-records-'))
    process.env.XRPL_RECORDS_DIR = dir
    const client = fakeClient()
    vi.mocked(getXrplClient).mockResolvedValue(client as never)

    try {
      const run = await rlusdTestnetSetupWorkflow.createRun()
      const result = await run.start({ inputData })

      expect(result.status).toBe('success')
      expect(client.submitAndWait.mock.calls.map(([tx]) => tx)).toMatchObject([
        {
          TransactionType: 'TrustSet',
          LimitAmount: {
            currency: '524C555344000000000000000000000000000000',
            issuer: RLUSD_TESTNET_ISSUER,
            value: '10000',
          },
        },
      ])
      const output = (result as { result: { address: string; nextStep: string } }).result
      expect(output.address).toMatch(/^r/)
      expect(output.nextStep).toContain('https://tryrlusd.com/')
      expect(output.nextStep).toContain('Testnet')
      expect(JSON.stringify(output)).not.toMatch(/seed|privateKey/i)
    } finally {
      delete process.env.XRPL_RECORDS_DIR
      await rm(dir, { recursive: true })
    }
  })

  it('fails when the trust line fails on ledger', async () => {
    vi.mocked(getXrplClient).mockResolvedValue(fakeClient('tecNO_LINE_INSUF_RESERVE') as never)

    const run = await rlusdTestnetSetupWorkflow.createRun()
    const result = await run.start({ inputData })

    expect(result.status).toBe('failed')
    expect(JSON.stringify(result)).toContain('tecNO_LINE_INSUF_RESERVE')
  })
})

describe('rlusdTestnetSetupWorkflowSchema', () => {
  const base = { network: 'wss://s.altnet.rippletest.net:51233/' }

  it('defaults the trust line limit to what the faucet gives', () => {
    expect(rlusdTestnetSetupWorkflowSchema.parse(base).trustlineLimit).toBe('10000')
  })

  it('refuses mainnet', () => {
    expect(rlusdTestnetSetupWorkflowSchema.safeParse({ network: 'wss://xrplcluster.com/' }).success).toBe(false)
  })
})
