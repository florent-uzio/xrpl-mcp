import { describe, expect, it } from 'vitest'
import { changesetProblem } from './changeset-rules.mjs'

describe('changesetProblem', () => {
  it('asks for a changeset when shipped code changed without one', () => {
    expect(changesetProblem(['src/tools/server-info.ts'])).toMatch(/npm run changeset/)
  })

  it('accepts shipped code with a new changeset', () => {
    expect(changesetProblem(['src/tools/server-info.ts', '.changeset/brave-lions-sing.md'])).toBeNull()
  })

  it('ignores tests, test helpers, docs, CI and scripts', () => {
    const files = [
      'src/tools/server-info.test.ts',
      'src/tools/transactions/test-helpers.ts',
      'scripts/check-changeset.mjs',
      'docs/adr/0001.md',
      'README.md',
      'CLAUDE.md',
      '.github/workflows/ci.yml',
    ]
    expect(changesetProblem(files)).toBeNull()
  })

  it('does not count the changeset README or config as a changeset', () => {
    expect(changesetProblem(['src/catalog.ts', '.changeset/README.md', '.changeset/config.json'])).not.toBeNull()
  })
})
