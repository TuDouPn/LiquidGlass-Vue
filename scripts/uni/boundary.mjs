import { relative } from 'node:path'
import { execFileSync } from 'node:child_process'

// Both normal entries and the benchmark must use only the uni-app tree.
// An explicit --bench --ref can read a historical git object, never the
// working Web implementation. Before the split the files lived in src/.
export function uniBoundary(revision) {
  const mobile = 'scripts/uni/components/'
  const fromRoot = id => relative(process.cwd(), id).replaceAll('\\', '/')
  const historical = revision && (execFileSync('git', ['ls-tree', '-d', '--name-only', revision, 'scripts/uni/components'], {encoding:'utf8'}).trim() ? mobile : 'src/components/')
  return {
    name: 'uni-component-boundary', enforce: 'pre',
    load(id) {
      const file = fromRoot(id)
      if (file.startsWith('src/')) this.error('Web source imported into uni-app: ' + file)
      if (historical && file.startsWith(mobile) && !file.includes('?')) {
        return execFileSync('git', ['show', revision + ':' + historical + file.slice(mobile.length)], { encoding:'utf8' })
      }
    },
  }
}
