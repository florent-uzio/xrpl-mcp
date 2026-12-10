import type { ToolAnnotations } from '@mastra/core/tools'

/**
 * MCP tool annotations: hints clients use to auto-allow reads and confirm writes. Every exposed tool sets one of these
 * presets with `mcp: { annotations }` (checked by src/catalog.test.ts).
 */

/** Pure or local reads: conversions, local key generation, the server's own state. No network, no side effect. */
export const LOCAL_READ = {
  readOnlyHint: true,
  openWorldHint: false,
} as const satisfies ToolAnnotations

/** Reads a ledger node (and may sign locally) without changing the ledger. */
export const NETWORK_READ = {
  readOnlyHint: true,
  openWorldHint: true,
} as const satisfies ToolAnnotations

/** Submits a transaction: it changes the ledger for good, and sending it again sends a new transaction. */
export const LEDGER_WRITE = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: true,
} as const satisfies ToolAnnotations

/** Only adds: a faucet funding on a test network. */
export const TESTNET_FUNDING = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
} as const satisfies ToolAnnotations

/** Only adds a file on this machine (a flow record). */
export const LOCAL_WRITE = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
} as const satisfies ToolAnnotations
