import { createTool } from '@mastra/core/tools'
import { SubmittableTransaction } from 'xrpl'
import z from 'zod'
import { networkSchema } from '../../../helpers'

type CreateToolConfig = Parameters<typeof createTool>[0]

/**
 * Configuration for creating a transaction tool
 */
export type TransactionToolConfig<T extends SubmittableTransaction, S extends FactorySchema> = {
  /** The tool ID (e.g., 'submitPayment', 'submitAccountSet') */
  toolId: string
  /** Detailed description of the transaction and its fields */
  description: string
  /** Maps the input to the transaction. Optional: the input is used as is. Currency codes are hex-encoded afterwards. */
  buildTransaction?: (params: z.infer<S['inputSchema']>) => T
  /** Optional function to validate transaction before submission */
  validateTransaction?: (txn: T) => void | Promise<void>
  /** Optional async step after validation to complete the transaction before submission (e.g. extra signatures) */
  prepareTransaction?: (props: { txn: T; input: z.infer<S['inputSchema']>; network: string }) => Promise<T>
} & Omit<CreateToolConfig, 'id' | 'inputSchema' | 'execute'>

/**
 * Output schema shared by all transaction tools (the submitAndWait response).
 * Fields are optional and extra fields are kept, so a valid response is never rejected. No descriptions: this schema
 * is repeated in ~70 tools, and how to read a result (ok, tec*) is in the server instructions.
 */
export const transactionResponseSchema = z.looseObject({
  ok: z.boolean(),
  engine_result: z.string(),
  result: z.looseObject({
    hash: z.string().optional(),
    validated: z.boolean().optional(),
    ledger_index: z.number().optional(),
    meta: z.unknown().optional(),
  }),
})

/**
 * Common input schema for all transaction tools
 */
export const baseTransactionSchema = z.object({
  network: networkSchema,
  seed: z.string().describe("Account's seed, test networks only (mainnet: sign elsewhere, use submitSignedBlob)"),
})

/**
 * This is a schema for the input schema of the transaction tool factory
 */
export const factorySchema = z.object({
  inputSchema: z.instanceof(z.ZodObject).describe('The input schema for the transaction tool'),
})

export type FactorySchema = z.infer<typeof factorySchema>
