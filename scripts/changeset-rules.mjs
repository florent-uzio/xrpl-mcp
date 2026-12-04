// Which pull requests need a changeset (RELEASING.md): the ones that change code reaching the published bundle.
const reachesBundle = file =>
  file.startsWith('src/') && !/\.test\.[cm]?[jt]s$/.test(file) && !file.endsWith('/test-helpers.ts')
const isChangeset = file => /^\.changeset\/(?!README\.md$).+\.md$/.test(file)

/** The problem message for the files a PR adds or changes, or null when it is fine. */
export const changesetProblem = files => {
  if (!files.some(reachesBundle) || files.some(isChangeset)) return null

  return 'This PR changes code that ships in the bundle but adds no changeset. Run `npm run changeset` and commit the generated .changeset/*.md file (see RELEASING.md).'
}
