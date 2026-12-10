import { createTool } from '@mastra/core/tools'
import { decodeMPTokenMetadata, validateMPTokenMetadata } from 'xrpl'
import { z } from 'zod'
import { mptMetadataSchema } from './transactions/shared/mpt-metadata'
import { LOCAL_READ } from './annotations'

export const decodeMPTokenMetadataTool = createTool({
  id: 'decodeMPTokenMetadata',
  mcp: { annotations: LOCAL_READ },
  description:
    'Decode the hex MPTokenMetadata of an MPT issuance (from a ledger entry or a transaction) into its XLS-89 JSON object. Needs no network. Also lists the XLS-89 problems of the value, if any.',
  inputSchema: z.object({ hex: z.string().describe('The hex MPTokenMetadata value') }),
  outputSchema: z.object({
    metadata: mptMetadataSchema.or(z.record(z.string(), z.unknown())),
    warnings: z.array(z.string()).describe('XLS-89 problems; empty when the metadata is valid'),
  }),
  execute: async ({ hex }) => ({
    metadata: { ...decodeMPTokenMetadata(hex) },
    warnings: validateMPTokenMetadata(hex),
  }),
})
