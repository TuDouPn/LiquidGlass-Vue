// Fail the site build when the Vite output cannot be opened as a single-page app.
//
// This site is not prerendered per route (the router is a hash router), so the check is the
// emitted index and the local assets it points at. A missing script would still make `vite build`
// look successful while the published page stays blank.
import { existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const indexPath = join(root, 'index.html')
if (!existsSync(indexPath)) {
  console.error(`[verify-static-build] No dist/index.html. The site build did not emit a page.`)
  process.exit(1)
}
const html = readFileSync(indexPath, 'utf8')
if (!html.includes('id="app"')) {
  console.error('[verify-static-build] dist/index.html has no #app root.')
  process.exit(1)
}
const refs = [...html.matchAll(/\b(?:src|href)="(\.\/[^"]+)"/g)].map((match) => match[1])
const missing = refs.filter((ref) => !existsSync(join(root, decodeURIComponent(ref.replace(/^\.\//, '').split('?')[0]))))
if (!refs.some((ref) => ref.endsWith('.js') || ref.includes('.js?'))) {
  console.error('[verify-static-build] dist/index.html does not reference a built script.')
  process.exit(1)
}
if (missing.length) {
  console.error('[verify-static-build] Built HTML points at files that were not emitted:\n' + missing.map((ref) => `  - ${ref}`).join('\n'))
  process.exit(1)
}
console.log(`[verify-static-build] index.html and ${refs.length} local asset(s) OK.`)
