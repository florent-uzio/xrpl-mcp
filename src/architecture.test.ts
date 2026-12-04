import { readdirSync, readFileSync } from 'node:fs'
import { join, normalize, relative, resolve, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = __dirname

/** Layers from the bottom up: a layer may import itself and the layers below it, never one above. */
const LAYERS = ['helpers', 'tools', 'workflows'] as const

const layerOf = (absolutePath: string) => {
  const [top] = relative(SRC, absolutePath).split(sep)
  return LAYERS.find(layer => layer === top)
}

const IMPORT = /(?:from|import)\s*\(?\s*['"](\.[^'"]*)['"]/g

/** The relative imports of the given files that reach a layer above their own. Paths are relative to `src`. */
export const layerViolations = (files: { path: string; text: string }[]) =>
  files.flatMap(({ path, text }) => {
    const own = layerOf(resolve(SRC, path))
    if (own === undefined) return []

    return [...text.matchAll(IMPORT)]
      .map(([, specifier]) => ({ specifier, target: layerOf(normalize(resolve(SRC, path, '..', specifier))) }))
      .filter(({ target }) => target !== undefined && LAYERS.indexOf(target) > LAYERS.indexOf(own))
      .map(({ specifier }) => `${path} imports ${specifier}`)
  })

describe('layerViolations', () => {
  it('flags a tool that imports a workflow', () => {
    const files = [
      { path: 'tools/transactions/payment/payment.ts', text: `import { x } from '../../../workflows/steps'` },
    ]
    expect(layerViolations(files)).toEqual(['tools/transactions/payment/payment.ts imports ../../../workflows/steps'])
  })

  it('flags a helper that imports a tool or a workflow', () => {
    const files = [
      { path: 'helpers/ledger.ts', text: `import { a } from '../tools'\nexport * from '../workflows/results'` },
    ]
    expect(layerViolations(files)).toHaveLength(2)
  })

  it('flags a dynamic import', () => {
    const files = [{ path: 'tools/server-info.ts', text: `const w = await import('../workflows')` }]
    expect(layerViolations(files)).toHaveLength(1)
  })

  it('allows imports of the same layer or a lower one', () => {
    const files = [
      {
        path: 'workflows/steps.ts',
        text: `import { a } from '../tools'\nimport { b } from '../helpers'\nimport { c } from './results'`,
      },
      { path: 'tools/server-info.ts', text: `import { b } from '../helpers'\nimport { z } from 'zod'` },
    ]
    expect(layerViolations(files)).toEqual([])
  })
})

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory()
      ? sourceFiles(join(dir, entry.name))
      : entry.name.endsWith('.ts')
        ? [join(dir, entry.name)]
        : [],
  )

describe('source layering', () => {
  it('keeps helpers below tools, and tools below workflows', () => {
    const files = sourceFiles(SRC).map(file => ({ path: relative(SRC, file), text: readFileSync(file, 'utf8') }))
    expect(layerViolations(files)).toEqual([])
  })
})
