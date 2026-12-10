import { describe, expect, it } from 'vitest'
import { allTools } from './catalog'
import { coreTools, parseToolsets, TOOLSET_NAMES, TOOLSETS, toolsOf } from './toolsets'

const toolsetTools = Object.values(TOOLSETS).flatMap(toolset => [...toolset.tools])

describe('toolsets', () => {
  it('only name tools of the catalog', () => {
    for (const id of toolsetTools) expect(Object.keys(allTools), id).toContain(id)
  })

  it('name each tool once', () => {
    expect(new Set(toolsetTools).size).toBe(toolsetTools.length)
  })

  it('split the catalog between core and the toolsets', () => {
    expect(Object.keys(coreTools).length + toolsetTools.length).toBe(Object.keys(allTools).length)
    expect(Object.keys({ ...coreTools, ...toolsOf(TOOLSET_NAMES) }).sort()).toEqual(Object.keys(allTools).sort())
  })

  // Core: what most sessions need, and every read so a lookup never waits on enableToolsets.
  it('keep every read, conversion and the three everyday submit tools in core', () => {
    for (const tool of Object.values(allTools).filter(tool => tool.id.startsWith('get'))) {
      expect(coreTools, tool.id).toHaveProperty(tool.id)
    }
    const core = Object.keys(coreTools).filter(id => id.startsWith('submit'))
    expect(core.sort()).toEqual(['submitPayment', 'submitSignedBlob', 'submitTrustSet'])
  })
})

describe('parseToolsets', () => {
  it('loads no toolset when unset or empty', () => {
    expect(parseToolsets(undefined)).toEqual([])
    expect(parseToolsets(' ')).toEqual([])
  })

  it('loads every toolset with "all"', () => {
    expect(parseToolsets('all')).toEqual(TOOLSET_NAMES)
  })

  it('reads a comma-separated list, once each', () => {
    expect(parseToolsets('amm, nft,amm')).toEqual(['amm', 'nft'])
  })

  it('fails on an unknown name instead of hiding tools', () => {
    expect(() => parseToolsets('amm,nfts')).toThrow(/Unknown toolset "nfts"/)
  })
})
