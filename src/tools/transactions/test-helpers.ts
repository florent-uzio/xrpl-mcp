import { SubmittableTransaction } from 'xrpl'
import { beforeEach, vi } from 'vitest'
import { getXrplClient } from '../../helpers'
import * as tools from '../index'

/**
 * Runs a transaction tool through its real `execute` against a fake testnet client.
 *
 * The test file must mock the helpers module itself (vi.mock is hoisted per file):
 *   vi.mock('../../helpers', async importOriginal => ({
 *     ...(await importOriginal<typeof import('../../helpers')>()),
 *     getXrplClient: vi.fn(),
 *   }))
 * then call `useFakeClient()` at the top level.
 */

export const TESTNET = 'wss://s.altnet.rippletest.net:51233/'
export const SEED = 'sEdTM1uX8pu2do5XvTnutH6HsouMaM2'

type ExecutableTool = { execute: (input: unknown, context: unknown) => Promise<unknown> }

/** The transactions the fake client was asked to submit. */
const submitted: SubmittableTransaction[] = []

const fakeClient = {
  url: TESTNET,
  autofill: async (tx: unknown) => tx,
  submitAndWait: async (tx: SubmittableTransaction) => {
    submitted.push(tx)
    return { result: { hash: 'HASH', validated: true, meta: { TransactionResult: 'tesSUCCESS' } } }
  },
}

/** Points getXrplClient at the fake client before each test. */
export const useFakeClient = () =>
  beforeEach(() => {
    vi.mocked(getXrplClient).mockResolvedValue(fakeClient as never)
  })

/**
 * Runs the tool and returns what reached the client (`tx`, undefined when nothing was submitted) and what the tool
 * returned (`result`). Mastra does not throw when the input fails the tool's schema: it returns a validation-error
 * result and never runs the tool, so assert on `result` for invalid input, not on a rejection.
 */
export const run = async (toolName: keyof typeof tools, txn: object) => {
  submitted.length = 0
  const result = await (tools[toolName] as unknown as ExecutableTool).execute({ network: TESTNET, seed: SEED, txn }, {})
  return { tx: submitted[0] as unknown as Record<string, unknown> | undefined, result }
}
