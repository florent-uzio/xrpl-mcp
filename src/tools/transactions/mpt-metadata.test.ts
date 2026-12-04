import { decodeMPTokenMetadata, encodeMPTokenMetadata, SubmittableTransaction } from 'xrpl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getXrplClient } from '../../helpers'
import * as tools from '../index'

vi.mock('../../helpers', async importOriginal => ({
  ...(await importOriginal<typeof import('../../helpers')>()),
  getXrplClient: vi.fn(),
}))

const TESTNET = 'wss://s.altnet.rippletest.net:51233/'
const SEED = 'sEdTM1uX8pu2do5XvTnutH6HsouMaM2'
const ISSUER = 'rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh'
const MPT_ID = '00000001' + 'A'.repeat(40)

type ExecutableTool = { execute: (input: unknown, context: unknown) => Promise<unknown> }

const submitted: SubmittableTransaction[] = []
const fakeClient = {
  url: TESTNET,
  autofill: async (tx: unknown) => tx,
  submitAndWait: async (tx: SubmittableTransaction) => {
    submitted.push(tx)
    return { result: { hash: 'HASH', validated: true, meta: { TransactionResult: 'tesSUCCESS' } } }
  },
}

const run = async (toolName: keyof typeof tools, txn: object) => {
  submitted.length = 0
  const result = await (tools[toolName] as unknown as ExecutableTool).execute({ network: TESTNET, seed: SEED, txn }, {})
  return { tx: submitted[0] as unknown as Record<string, unknown> | undefined, result }
}

const metadata = {
  ticker: 'TEST',
  name: 'Test Token',
  icon: 'https://example.com/icon.png',
  asset_class: 'defi',
  issuer_name: 'Test Issuer',
}
const hex = encodeMPTokenMetadata(metadata)

beforeEach(() => {
  vi.mocked(getXrplClient).mockResolvedValue(fakeClient as never)
})

const create = (MPTokenMetadata: unknown) => ({
  TransactionType: 'MPTokenIssuanceCreate',
  Account: ISSUER,
  MPTokenMetadata,
})
const set = (MPTokenMetadata: unknown) => ({
  TransactionType: 'MPTokenIssuanceSet',
  Account: ISSUER,
  MPTokenIssuanceID: MPT_ID,
  MPTokenMetadata,
})

describe.each([
  ['submitMPTokenIssuanceCreateTool', create],
  ['submitMPTokenIssuanceSetTool', set],
] as const)('%s MPTokenMetadata', (toolName, build) => {
  it('passes a hex string through unchanged', async () => {
    const { tx } = await run(toolName, build('abcdef'))
    expect(tx?.MPTokenMetadata).toBe('abcdef')
  })

  it('encodes an XLS-89 object to hex', async () => {
    const { tx } = await run(toolName, build(metadata))
    expect(tx?.MPTokenMetadata).toBe(hex)
    expect(decodeMPTokenMetadata(tx?.MPTokenMetadata as string)).toMatchObject(metadata)
  })

  // Mastra reports an input that fails the schema as a validation error result, without running the tool
  it('names the XLS-89 problem of an invalid object', async () => {
    const { tx, result } = await run(toolName, build({ ...metadata, ticker: 'too long ticker' }))
    expect(tx).toBeUndefined()
    expect(JSON.stringify(result)).toMatch(/ticker/)
  })

  it('refuses an object that encodes to more than 1024 bytes', async () => {
    const { tx, result } = await run(toolName, build({ ...metadata, desc: 'x'.repeat(1100) }))
    expect(tx).toBeUndefined()
    expect(JSON.stringify(result)).toMatch(/1024/)
  })
})

describe('decodeMPTokenMetadata', () => {
  const execute = (hexInput: string) =>
    (tools.decodeMPTokenMetadataTool as unknown as ExecutableTool).execute({ hex: hexInput }, {})

  it('decodes hex to the XLS-89 JSON', async () => {
    expect(await execute(hex)).toMatchObject({ metadata })
  })

  it('reports XLS-89 problems of a decodable value', async () => {
    const result = await execute(encodeMPTokenMetadata({ ...metadata, ticker: 'bad ticker' } as never))
    expect(result).toMatchObject({ warnings: expect.arrayContaining([expect.stringMatching(/ticker/)]) })
  })

  it('rejects hex that is not JSON', async () => {
    await expect(execute('abcdef')).rejects.toThrow()
  })
})
