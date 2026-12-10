import { createTool } from '@mastra/core/tools'
import type { Workflow } from '@mastra/core/workflows'
import { TESTNET_FUNDING } from './tools/annotations'

type AnyWorkflow = Workflow<any, any, any, any, any, any, any>

/** A storage v2 run result has a `steps` loader: read it, so the answer carries the step results (as Mastra does). */
const withLoadedSteps = async <T extends { steps?: unknown }>(result: T) =>
  typeof result.steps === 'function' ? { ...result, steps: await result.steps() } : result

/**
 * The `run_<key>` tool of a workflow. It replaces the one MCPServer derives from `workflows`, which runs the workflow
 * without the MCP context, so its steps cannot report progress. This one streams the run and sends one progress
 * notification per step (a no-op unless the client sent a progressToken). Same name, description, input and result.
 */
export const createWorkflowTool = (key: string, workflow: AnyWorkflow) => {
  const steps = workflow.stepGraph.flatMap(entry => (entry.type === 'step' ? [entry.step] : []))

  return createTool({
    id: `run_${key}`,
    description: `Run workflow '${key}'. Workflow description: ${workflow.description}`,
    inputSchema: workflow.inputSchema,
    // Test networks only: it funds new wallets and adds tokens and ledger entries, never changes existing ones
    mcp: { toolType: 'workflow', annotations: TESTNET_FUNDING },
    execute: async (inputData, context) => {
      const progress = (done: number, message: string) =>
        context?.mcp?.progress?.({ progress: done, total: steps.length, message })

      const run = await workflow.createRun({ runId: context?.requestContext?.get('runId') as string | undefined })
      const output = run.stream({
        inputData,
        requestContext: context?.requestContext,
        tracingContext: context?.tracingContext,
      })

      let done = 0
      for await (const chunk of output.fullStream) {
        if (chunk.type === 'workflow-step-start') {
          const step = steps.find(s => s.id === chunk.payload.id)
          await progress(done, `Step ${done + 1}/${steps.length}: ${step?.description ?? chunk.payload.id}`)
        } else if (chunk.type === 'workflow-step-result') {
          done++
        }
      }

      const result = await output.result
      // Progress must increase: the last notification marks the end, whatever the outcome
      await progress(steps.length, result.status === 'success' ? 'Done' : `Stopped: ${result.status}`)
      return withLoadedSteps(result)
    },
  })
}

export const workflowTools = (workflows: Record<string, AnyWorkflow>) =>
  Object.fromEntries(
    Object.entries(workflows).map(([key, workflow]) => [`run_${key}`, createWorkflowTool(key, workflow)]),
  )
