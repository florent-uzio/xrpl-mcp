import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { SubmittableTransaction, Wallet } from 'xrpl'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getXrplClient } from './helpers'
import { createXrplMcpServer } from './server'
import { createWorkflowTool } from './workflow-tools'
import { iouIssuanceWorkflow } from './workflows'

vi.mock('./helpers', async importOriginal => ({
  ...(await importOriginal<typeof import('./helpers')>()),
  getXrplClient: vi.fn(),
}))

/** A fake testnet client: wallets are funded offline, every transaction gets `result`. */
const fakeClient = (trustSetResult = 'tesSUCCESS') => ({
  url: 'wss://s.altnet.rippletest.net:51233/',
  fundWallet: vi.fn(async () => ({ wallet: Wallet.generate() })),
  autofill: vi.fn(async (tx: unknown) => tx),
  submitAndWait: vi.fn(async (tx: SubmittableTransaction) => ({
    result: {
      hash: `${tx.TransactionType}-HASH`,
      validated: true,
      meta: { TransactionResult: tx.TransactionType === 'TrustSet' ? trustSetResult : 'tesSUCCESS' },
    },
  })),
})

const inputData = {
  network: 'wss://s.altnet.rippletest.net:51233/',
  trustline: { currency: 'USD', trustlineLimit: '1000' },
  issuerSettings: {},
  holders: 1,
  mintAmount: '10',
}

const tool = createWorkflowTool('iou-issuance', iouIssuanceWorkflow)
const run = (progress?: ReturnType<typeof vi.fn>) =>
  tool.execute!(inputData as never, (progress ? { mcp: { progress } } : {}) as never) as Promise<any>

let dir: string
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'workflow-tool-'))
  process.env.XRPL_RECORDS_DIR = dir
})
afterEach(async () => {
  delete process.env.XRPL_RECORDS_DIR
  await rm(dir, { recursive: true })
})

describe('workflow tools', () => {
  it('reports one progress notification per step, then the end, always increasing', async () => {
    vi.mocked(getXrplClient).mockResolvedValue(fakeClient() as never)
    const progress = vi.fn(async (_params: { progress: number; total: number; message: string }) => {})

    expect((await run(progress)).status).toBe('success')

    const sent = progress.mock.calls.map(([params]) => params)
    expect(sent.map(p => p.progress)).toEqual([0, 1, 2, 3, 4, 5])
    expect(sent.every(p => p.total === 5)).toBe(true)
    expect(sent[0].message).toBe('Step 1/5: Creates and funds wallets for the issuer and all token holders')
    expect(sent.at(-1)?.message).toBe('Done')
  })

  it('ends the progress with the status when a step fails', async () => {
    vi.mocked(getXrplClient).mockResolvedValue(fakeClient('tecNO_LINE_INSUF_RESERVE') as never)
    const progress = vi.fn(async (_params: { progress: number; total: number; message: string }) => {})

    expect((await run(progress)).status).toBe('failed')

    const sent = progress.mock.calls.map(([params]) => params)
    expect(sent.at(-1)).toMatchObject({ progress: 5, message: 'Stopped: failed' })
    const values = sent.map(p => p.progress)
    expect(values.every((value, i) => i === 0 || value > values[i - 1])).toBe(true)
  })

  it('returns what run.start returns', async () => {
    vi.mocked(getXrplClient).mockResolvedValue(fakeClient() as never)
    const viaTool = await run()

    const started = await (await iouIssuanceWorkflow.createRun()).start({ inputData })
    expect(Object.keys(viaTool).sort()).toEqual(Object.keys(started).sort())
    expect(Object.keys(viaTool.steps)).toEqual(Object.keys(started.steps))
  })

  it('runs without progress when the client sent no progressToken', async () => {
    vi.mocked(getXrplClient).mockResolvedValue(fakeClient() as never)
    expect((await run()).status).toBe('success')
  })

  it('is what the server lists, with annotations', async () => {
    const server = createXrplMcpServer()
    expect(server.tools()['run_iou-issuance'].mcp).toMatchObject({
      toolType: 'workflow',
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    })
    const info = (await server.getToolListInfo()).tools.find(t => t.name === 'run_iou-issuance')
    expect(info?.description).toBe(
      `Run workflow 'iou-issuance'. Workflow description: ${iouIssuanceWorkflow.description}`,
    )
  })
})
