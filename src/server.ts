import type { ToolsInput } from '@mastra/core/agent'
import { MCPServer } from '@mastra/mcp'
import packageJson from '../package.json'
import { workflows } from './catalog'
import { INSTRUCTIONS } from './tools/instructions'
import { coreTools, createEnableToolsetsTool, type ToolsetName, toolsOf } from './toolsets'

type Options = {
  /** Toolsets listed at startup, on top of the core tools (docs/adr/0002). The rest load with enableToolsets. */
  toolsets?: readonly ToolsetName[]
}

export const createXrplMcpServer = ({ toolsets = [] }: Options = {}) => {
  const enabled = new Set(toolsets)
  const server: MCPServer = new MCPServer({
    id: 'xrpl-mcp',
    name: 'XRPL',
    version: packageJson.version,
    description: 'XRP Ledger tools and token issuance workflows',
    instructions: INSTRUCTIONS,
    tools: {
      ...coreTools,
      ...toolsOf(toolsets),
      enableToolsets: createEnableToolsetsTool(() => server, enabled),
    } as ToolsInput,
    workflows,
  })
  return server
}
