import { createXrplMcpServer } from './server'
import { parseToolsets } from './toolsets'

// Started from any folder (npx), flow records must not land in the current directory.
process.env.XRPL_RECORDS_DIR ??= '~/.xrpl-mcp/records'

await createXrplMcpServer({ toolsets: parseToolsets(process.env.XRPL_TOOLSETS) }).startStdio()
