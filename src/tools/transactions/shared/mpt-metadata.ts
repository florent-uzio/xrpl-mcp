import { encodeMPTokenMetadata, validateMPTokenMetadata } from 'xrpl'
import { z } from 'zod'
import { isObject } from '../../../helpers'

/**
 * Token metadata following the XLS-89 standard (explorers and indexers rely on it).
 * Checked with xrpl.js's own validator (which includes the 1-1024 byte limit once encoded),
 * so a bad value is rejected before any wallet is funded or any transaction is signed.
 *
 * @see https://xrpl.org/docs/references/protocol/transactions/types/mptokenissuancecreate#mptokenmetadata-field
 */
export const mptMetadataSchema = z
  .object({
    ticker: z.string().describe('Uppercase letters and digits only, max 6 characters, e.g. "TEST"'),
    name: z.string().describe('Token name'),
    desc: z.string().optional().describe('Short description'),
    icon: z.string().describe('URL of the token icon'),
    asset_class: z.string().describe('One of: rwa, memes, wrapped, gaming, defi, other'),
    asset_subclass: z.string().optional().describe('Required when asset_class is rwa, e.g. "treasury"'),
    issuer_name: z.string().describe('Name of the issuer'),
    uris: z
      .array(z.object({ uri: z.string(), category: z.string(), title: z.string() }))
      .optional()
      .describe('Related links (category: website, social, docs, other)'),
    additional_info: z.union([z.string(), z.record(z.string(), z.unknown())]).optional(),
  })
  .superRefine((metadata, ctx) => {
    for (const message of validateMPTokenMetadata(encodeMPTokenMetadata(metadata))) {
      ctx.addIssue({ code: 'custom', message })
    }
  })

/** MPTokenMetadata as a transaction tool takes it: an XLS-89 JSON object (encoded for the model) or a hex string. */
export const mptMetadataInputSchema = z.union([z.string(), mptMetadataSchema])

/** Hex strings pass through unchanged; XLS-89 objects are validated (including the 1-1024 byte limit) and encoded to hex. */
export const encodeMetadataInput = (metadata: z.infer<typeof mptMetadataInputSchema> | undefined) => {
  if (!isObject(metadata)) return metadata

  const hex = encodeMPTokenMetadata(metadata)
  const problems = validateMPTokenMetadata(hex)
  if (problems.length > 0) throw new Error(`Invalid XLS-89 MPTokenMetadata: ${problems.join(' ')}`)

  return hex
}
