import type { OutputBundle } from 'rollup'
import type {} from 'vite'

// The Vue compiler records the modules rendered for this route. Traverse
// their static imports only. Keep interactive demos and raw source lazy.
export function routePreload(bundle: OutputBundle, modules: Set<string>, base: string) {
  const scripts = new Set<string>()
  const styles = new Set<string>()
  function rendered(id: string) {
    const relative = id.split('/src/').at(-1)
    return !!relative && modules.has('src/' + relative.split('?')[0])
  }
  function visit(file: string) {
    const chunk = bundle[file]
    if (scripts.has(file) || chunk?.type !== 'chunk' || chunk.isEntry) return
    scripts.add(file)
    // Browser-only widgets import their own CSS when the route mounts.
    // Do not make those stylesheets block the static document.
    if (chunk.moduleIds.some(rendered)) {
      for (const css of chunk.viteMetadata?.importedCss ?? []) styles.add(css)
    }
    for (const dep of chunk.imports) visit(dep)
  }
  for (const chunk of Object.values(bundle)) {
    if (chunk.type !== 'chunk' || !chunk.isDynamicEntry || !chunk.facadeModuleId) continue
    if (rendered(chunk.facadeModuleId)) visit(chunk.fileName)
  }
  if (!scripts.size) throw new Error('No client route for ' + Array.from(modules).join(', '))
  return [
    ...Array.from(styles, file => '<link rel="stylesheet" crossorigin href="' + base + file + '">'),
    ...Array.from(scripts, file => '<link rel="modulepreload" crossorigin href="' + base + file + '">'),
  ].join('')
}
