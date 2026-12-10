import { Tool } from '@mastra/core/tools'
import { describe, expect, it } from 'vitest'
import { allTools, workflows } from './catalog'
import * as toolsBarrel from './tools'
import { LEDGER_WRITE } from './tools/annotations'
import { INSTRUCTIONS } from './tools/instructions'

const barrelTools = Object.entries(toolsBarrel).filter(
  (entry): entry is [string, Tool<any, any, any, any>] => entry[1] instanceof Tool,
)

describe('catalog', () => {
  it('exposes every tool of the tools barrel under its own id', () => {
    expect(barrelTools.length).toBeGreaterThan(100)
    expect(Object.keys(allTools)).toHaveLength(barrelTools.length)
    for (const [, tool] of barrelTools) {
      expect(allTools[tool.id]).toBe(tool)
    }
  })

  it('names each tool after its export, without the Tool suffix', () => {
    for (const [exportName, tool] of barrelTools) {
      expect(`${tool.id}Tool`).toBe(exportName)
    }
  })

  it('names tools in camel case, as the sibling MCP servers do', () => {
    expect(Object.keys(allTools)).toEqual(
      expect.arrayContaining(['submitPayment', 'getMcpVersion', 'getXrpldApiVersions']),
    )
  })

  // Outside `code spans`, the only camelCase words in the instructions are tool names.
  it('knows every tool the instructions name', () => {
    const named = INSTRUCTIONS.replace(/`[^`]*`/g, '').match(/\b[a-z]+[A-Z]\w*/g)
    expect(named).not.toBeNull()
    for (const name of new Set(named)) {
      // enableToolsets is the server's own tool, not one of the catalog (src/toolsets.ts)
      expect([...Object.keys(allTools), 'enableToolsets'], `instructions name ${name}`).toContain(name)
    }
  })

  // Clients auto-allow reads and confirm writes from these hints.
  it('annotates every tool', () => {
    for (const tool of Object.values(allTools)) {
      expect(tool.mcp?.annotations, tool.id).toBeDefined()
    }
  })

  it('marks every submit tool as a ledger write, and nothing else', () => {
    for (const tool of Object.values(allTools)) {
      const isWrite = tool.mcp?.annotations === LEDGER_WRITE
      expect(isWrite, tool.id).toBe(tool.id.startsWith('submit'))
    }
  })

  it('marks every get tool as read-only', () => {
    for (const tool of Object.values(allTools).filter(tool => tool.id.startsWith('get'))) {
      expect(tool.mcp?.annotations?.readOnlyHint, tool.id).toBe(true)
    }
  })

  it('names each workflow once, in kebab case', () => {
    expect(Object.keys(workflows)).toEqual([
      'iou-issuance',
      'mpt-issuance',
      'confidential-mpt',
      'lending-setup',
      'rlusd-testnet-setup',
    ])
  })
})
