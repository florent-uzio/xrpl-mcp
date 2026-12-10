import { createTool, type Tool } from '@mastra/core/tools'
import type { MCPServer } from '@mastra/mcp'
import { z } from 'zod'
import { allTools } from './catalog'

/**
 * Tools load by toolset (docs/adr/0002). The core tools are listed at startup; each toolset below is added to the
 * running server when the model calls enableToolsets, and the client is told the tool list changed.
 * A tool is in core unless a toolset names it.
 */
export const TOOLSETS = {
  account: {
    description:
      'Account settings and control: AccountSet, AccountDelete, regular key, signer list, multisigned submit, tickets, deposit preauth, delegation',
    tools: [
      'submitAccountSet',
      'submitAccountDelete',
      'submitSetRegularKey',
      'submitSignerListSet',
      'submitMultisigned',
      'submitTicketCreate',
      'submitDepositPreauth',
      'submitDelegateSet',
    ],
  },
  dex: {
    description: 'Order book offers: OfferCreate, OfferCancel',
    tools: ['submitOfferCreate', 'submitOfferCancel'],
  },
  amm: {
    description: 'Automated market makers: create, deposit, withdraw, vote, bid, delete, clawback',
    tools: [
      'submitAmmCreate',
      'submitAmmDeposit',
      'submitAmmWithdraw',
      'submitAmmVote',
      'submitAmmBid',
      'submitAmmDelete',
      'submitAmmClawback',
    ],
  },
  nft: {
    description: 'NFTs: mint, modify, burn, create/accept/cancel offers',
    tools: [
      'submitNFTokenMint',
      'submitNFTokenModify',
      'submitNFTokenBurn',
      'submitNFTokenCreateOffer',
      'submitNFTokenAcceptOffer',
      'submitNFTokenCancelOffer',
    ],
  },
  mpt: {
    description:
      'Multi-purpose tokens and token clawback: MPTokenIssuanceCreate/Set/Destroy, MPTokenAuthorize, Clawback',
    tools: [
      'submitMPTokenIssuanceCreate',
      'submitMPTokenIssuanceSet',
      'submitMPTokenIssuanceDestroy',
      'submitMPTokenAuthorize',
      'submitClawback',
    ],
  },
  confidential: {
    description:
      'Confidential MPT transfers (encrypted balances): convert, send, merge inbox, convert back, clawback, and their prepare tools',
    tools: [
      'submitConfidentialMPTConvert',
      'submitConfidentialMPTSend',
      'submitConfidentialMPTMergeInbox',
      'submitConfidentialMPTConvertBack',
      'submitConfidentialMPTClawback',
      'prepareConfidentialConvert',
      'prepareConfidentialClawback',
      'prepareConfidentialBatch',
    ],
  },
  escrow: {
    description: 'Conditional and deferred payments: escrows, checks, payment channels',
    tools: [
      'submitEscrowCreate',
      'submitEscrowFinish',
      'submitEscrowCancel',
      'submitCheckCreate',
      'submitCheckCash',
      'submitCheckCancel',
      'submitPaymentChannelCreate',
      'submitPaymentChannelFund',
      'submitPaymentChannelClaim',
    ],
  },
  vault: {
    description: 'Single asset vaults: create, set, deposit, withdraw, clawback, delete',
    tools: [
      'submitVaultCreate',
      'submitVaultSet',
      'submitVaultDeposit',
      'submitVaultWithdraw',
      'submitVaultClawback',
      'submitVaultDelete',
    ],
  },
  lending: {
    description:
      'Lending protocol: loan brokers, cover, loans (signLoanSet, prepareLoanSet, LoanSet, LoanPay, LoanManage, LoanDelete)',
    tools: [
      'submitLoanBrokerSet',
      'submitLoanBrokerDelete',
      'submitLoanBrokerCoverDeposit',
      'submitLoanBrokerCoverWithdraw',
      'submitLoanBrokerCoverClawback',
      'signLoanSet',
      'prepareLoanSet',
      'submitLoanSet',
      'submitLoanPay',
      'submitLoanManage',
      'submitLoanDelete',
    ],
  },
  identity: {
    description: 'Credentials, DIDs, permissioned domains and price oracles',
    tools: [
      'submitCredentialCreate',
      'submitCredentialAccept',
      'submitCredentialDelete',
      'submitDIDSet',
      'submitDIDDelete',
      'submitPermissionedDomainSet',
      'submitPermissionedDomainDelete',
      'submitOracleSet',
      'submitOracleDelete',
    ],
  },
  sponsorship: {
    description:
      'Sponsored transactions (XLS-68): SponsorshipSet, SponsorshipTransfer, signAsSponsor, prepareSponsored',
    tools: ['submitSponsorshipSet', 'submitSponsorshipTransfer', 'signAsSponsor', 'prepareSponsored'],
  },
  batch: {
    description: 'Atomic batches of inner transactions (XLS-56): Batch',
    tools: ['submitBatch'],
  },
} as const satisfies Record<string, { description: string; tools: readonly (keyof typeof allTools & string)[] }>

export type ToolsetName = keyof typeof TOOLSETS

export const TOOLSET_NAMES = Object.keys(TOOLSETS) as ToolsetName[]

type AnyTool = Tool<any, any, any, any>

const pick = (ids: readonly string[]) =>
  Object.fromEntries(ids.map(id => [id, allTools[id]])) as Record<string, AnyTool>

const inToolset = new Set<string>(Object.values(TOOLSETS).flatMap(toolset => toolset.tools))

/** The tools listed at startup whatever the configuration: every tool no toolset names. */
export const coreTools = Object.fromEntries(Object.entries(allTools).filter(([id]) => !inToolset.has(id))) as Record<
  string,
  AnyTool
>

export const toolsOf = (names: readonly ToolsetName[]) => pick(names.flatMap(name => TOOLSETS[name].tools))

/**
 * Parses XRPL_TOOLSETS: unset or empty → none (core only), "all" → every toolset, else comma-separated names.
 * An unknown name throws, so a typo fails at startup instead of hiding tools.
 */
export const parseToolsets = (value: string | undefined): ToolsetName[] => {
  const names = (value ?? '')
    .split(',')
    .map(name => name.trim())
    .filter(Boolean)
  if (names.includes('all')) return TOOLSET_NAMES
  for (const name of names) {
    if (!(name in TOOLSETS)) {
      throw new Error(`Unknown toolset "${name}" in XRPL_TOOLSETS. Use "all" or any of: ${TOOLSET_NAMES.join(', ')}`)
    }
  }
  return [...new Set(names)] as ToolsetName[]
}

const toolsetList = TOOLSET_NAMES.map(name => `- ${name}: ${TOOLSETS[name].description}`).join('\n')

/**
 * The tool that adds toolsets to the running server. `getServer` is called on use, so the tool can be passed to the
 * server it acts on. `enabled` is shared with the server factory: it holds the toolsets already listed.
 */
export const createEnableToolsetsTool = (getServer: () => MCPServer, enabled: Set<ToolsetName>) =>
  createTool({
    id: 'enableToolsets',
    description: `Load more tools. Only the core tools (reads, conversions, wallets, flow records, workflows, submitPayment, submitTrustSet, submitSignedBlob) are listed at first. Call this before you need a tool from one of these toolsets:
${toolsetList}

The new tools are listed right after this call. Enabling a toolset twice does nothing.`,
    inputSchema: z.object({
      toolsets: z
        .array(z.enum(TOOLSET_NAMES as [ToolsetName, ...ToolsetName[]]))
        .min(1)
        .describe('Toolsets to load'),
    }),
    outputSchema: z.object({
      added: z.array(z.string()).describe('Tools now listed'),
      alreadyEnabled: z.array(z.string()).describe('Toolsets that were already loaded'),
    }),
    // Changes only what this server lists, and only by adding
    mcp: { annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
    execute: async ({ toolsets }) => {
      const fresh = toolsets.filter(name => !enabled.has(name))
      const tools = toolsOf(fresh)
      if (fresh.length > 0) {
        await getServer().toolActions.add(tools)
        for (const name of fresh) enabled.add(name)
      }
      return { added: Object.keys(tools), alreadyEnabled: toolsets.filter(name => !fresh.includes(name)) }
    },
  })
