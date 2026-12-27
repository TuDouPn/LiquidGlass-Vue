import type { Plugin } from 'vite'
import { catalog } from '../src/site/catalog'
import { getComponentDocs } from '../src/site/component-docs'
import { componentUpdates } from '../src/site/component-updates'
import { componentImport, installCommands } from '../src/site/component-snippets'

// Generate page modules in memory from the same sources as the Markdown export
// and release timeline. No translated copies to keep in sync on disk.
const registry = 'virtual:component-pages'
const snippets = 'virtual:component-highlights'
const prefix = 'virtual:docs-'

export function componentPages(): Plugin {
  const pages = new Map<string, string>()
  for (const language of ['zh-CN', 'en'] as const) {
    const index = language === 'en' ? 1 : 0
    const docs = getComponentDocs((zh, en) => index ? en : zh)
    for (const { slug } of catalog) {
      const updates = componentUpdates
        .filter(update => update.component === slug)
        .sort((a, b) => b.date.localeCompare(a.date))
        .map(({ date, version, title, description }, key) => ({
          key, date, version, title: title[index], description: description[index],
        }))
      pages.set(slug + '-' + language, JSON.stringify({ ...docs[slug], updates }))
    }
  }
  return {
    name: 'site-component-pages',
    resolveId(id) {
      if (id === snippets || id === registry || id.startsWith(prefix) && pages.has(id.slice(prefix.length))) return '\0' + id
    },
    async load(id, options) {
      if (id === '\0' + snippets) {
        if (options?.ssr) return 'export default {}'
        const { highlightSnippet } = await import('../src/site/syntax-highlight')
        // The snippets mostly repeat the same import tokens. Share both
        // their text and theme colors, omitting unused parser offsets.
        const tokens = new Map<string, number>()
        const lines: Record<string, number[]> = {}
        async function add(code: string, language: 'shellscript' | 'typescript') {
          const parts = await highlightSnippet(code, language)
          lines[code] = parts.map(({ content, htmlStyle }) => {
            const key = JSON.stringify({ content, htmlStyle })
            if (!tokens.has(key)) tokens.set(key, tokens.size)
            return tokens.get(key)!
          })
        }
        for (const code of Object.values(installCommands)) await add(code, 'shellscript')
        for (const entry of catalog) await add(componentImport(entry), 'typescript')
        return `const tokens = [${[...tokens.keys()].join(',')}]
          const lines = ${JSON.stringify(lines)}
          for (const key in lines) lines[key] = lines[key].map(i => tokens[i])
          export default lines`
      }
      if (id === '\0' + registry) {
        const loaders = Array.from(pages.keys(), key =>
          JSON.stringify(key) + ': () => import(' + JSON.stringify(prefix + key) + ')')
        return 'export default {' + loaders.join(',') + '}'
      }
      if (id.startsWith('\0' + prefix)) return 'export default ' + pages.get(id.slice(prefix.length + 1))
    },
  }
}
