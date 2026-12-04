import { z } from 'zod'
import { ledgerSpecifierShape, paginationMarkerSchema, xrplAddressSchema } from '../../../../helpers'
import { defineMethodTool } from '../../shared'

export const getAccountSponsoringTool = defineMethodTool({
  id: 'getAccountSponsoring',
  command: 'account_sponsoring',
  description: `List the ledger objects whose reserve an account sponsors (XLS-68 Sponsorship). Same filters and paging as getAccountObjects.

Requires the Sponsor amendment to be enabled on the network: check it with getFeature before calling. For now it is enabled on devnet only, not on testnet or mainnet. Without the amendment the call returns an error or no objects.`,
  request: z.object({
    account: xrplAddressSchema.describe('Sponsor account address'),
    type: z
      .enum([
        'check',
        'deposit_preauth',
        'escrow',
        'nft_offer',
        'nft_page',
        'offer',
        'payment_channel',
        'signer_list',
        'state',
        'ticket',
        'bridge',
        'mptoken',
      ])
      .optional()
      .describe('Only sponsored objects of this type (state = trust lines, mptoken = MPT holdings)'),
    deletion_blockers_only: z.boolean().optional().describe('Only objects that block account deletion'),
    ...ledgerSpecifierShape,
    limit: z.number().int().min(10).max(400).optional().describe('Max results per page (10-400, default 200).'),
    marker: paginationMarkerSchema,
  }),
  result: {
    account: z.string().optional(),
    sponsored_objects: z.array(z.looseObject({ LedgerEntryType: z.string() })).optional(),
    marker: z.unknown().optional(),
  },
})
