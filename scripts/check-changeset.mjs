// CI: fails a pull request that changes shipped code without adding a changeset. Usage: node scripts/check-changeset.mjs <base-ref>
import { execSync } from 'node:child_process'
import { changesetProblem } from './changeset-rules.mjs'

const base = process.argv[2] ?? 'origin/main'
// Added, copied, modified or renamed files: a deleted changeset (the version PR consumes them) is not a new one.
const files = execSync(`git diff --name-only --diff-filter=ACMR ${base}...HEAD`, { encoding: 'utf8' })
  .split('\n')
  .filter(Boolean)

const problem = changesetProblem(files)
if (problem) {
  console.error(problem)
  process.exit(1)
}
console.log('Changeset check passed.')
