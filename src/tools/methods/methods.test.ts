import { describe, expect, it } from 'vitest'
import * as tools from '../index'

const queryTools = Object.entries(tools).filter(
  ([name]) => /^(get.+|ping)Tool$/.test(name) && !['getFlowRecordsTool', 'getMcpVersionTool'].includes(name),
) as unknown as [string, { id: string; inputSchema: { safeParse: (input: unknown) => { success: boolean } } }][]

const network = 'wss://s.altnet.rippletest.net:51233'
const account = 'rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh'

const getTool = (name: string) => tools[name as keyof typeof tools] as unknown as (typeof queryTools)[number][1]

describe('query tools', () => {
  it('has a unique id per tool', () => {
    const ids = queryTools.map(([, tool]) => tool.id)

    expect(new Set(ids).size).toBe(ids.length)
  })

  it('rejects input without a network', () => {
    queryTools.forEach(([name, tool]) => expect(tool.inputSchema.safeParse({}).success, name).toBe(false))
  })

  it.each([
    ['getTxTool', { transaction: 'A'.repeat(64) }],
    ['getLedgerTool', {}],
    ['submitSignedBlobTool', { tx_blob: '1200' + 'AB'.repeat(10) }],
    ['getBookOffersTool', { taker_gets: { currency: 'XRP' }, taker_pays: { currency: 'USD', issuer: account } }],
    ['getNftSellOffersTool', { nft_id: 'B'.repeat(64) }],
    ['getNoRippleCheckTool', { account, role: 'gateway' }],
    ['getAccountSponsoringTool', { account, type: 'state', limit: 10, ledger_index: 'validated' }],
  ])('%s accepts valid input', (name, request) => {
    expect(getTool(name).inputSchema.safeParse({ network, request }).success).toBe(true)
  })

  it.each([
    ['getTxTool', { transaction: 'short' }],
    ['getNftSellOffersTool', { nft_id: 'Z'.repeat(64) }],
    ['getVaultInfoTool', { vault_id: 'Z'.repeat(64) }],
    ['submitSignedBlobTool', { tx_blob: 'not hex' }],
    ['getNoRippleCheckTool', { account, role: 'admin' }],
    ['getAccountSponsoringTool', { account: 'not an address' }],
    ['getAccountSponsoringTool', { account, limit: 1 }],
  ])('%s rejects invalid input', (name, request) => {
    expect(getTool(name).inputSchema.safeParse({ network, request }).success).toBe(false)
  })

  it('getRipplePathFind accepts value "-1" for the largest possible amount', () => {
    const destination = 'rPT1Sjq2YGrBMTttX4GZHjKu9dyfzbpAYe'
    const request = (value: string) => ({
      network,
      request: {
        source_account: account,
        destination_account: destination,
        destination_amount: { currency: 'USD', issuer: destination, value },
      },
    })
    const pathFind = getTool('getRipplePathFindTool')

    expect(pathFind.inputSchema.safeParse(request('-1')).success).toBe(true)
    expect(pathFind.inputSchema.safeParse(request('-2')).success).toBe(false)
  })
})
