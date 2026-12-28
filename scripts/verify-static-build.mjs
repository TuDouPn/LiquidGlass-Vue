// The independently generated Markdown files enumerate every catalog entry.
// Checking only the HTML that happened to be emitted would miss absent pages.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..', 'dist')
const components = readdirSync(join(root, 'agent/components')).filter(file => file.endsWith('.md'))
if (!components.length) throw new Error('[verify-static-build] Missing component documentation.')
const routes = [
  '/', '/components', '/playground', '/perf', '/guide', '/guide/introduction', '/guide/ai', '/guide/changelog',
  ...components.map(file => '/components/' + file.slice(0, -3)),
]
const assets = new Set()
const errors = []
const hasHeading = body => body.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1].replace(/<[^>]+>/g, '').trim()
for (const route of routes) {
  const file = (route === '/' ? 'index' : route.slice(1)) + '.html'
  const path = join(root, file)
  const fail = message => errors.push(`dist/${file} — ${message}`)
  if (!statSync(path, { throwIfNoEntry: false })?.isFile()) {
    fail('missing page')
    continue
  }
  const html = readFileSync(path, 'utf8')
  const english = html.match(/<template id="prerender-en"[^>]*>([\s\S]*?)<\/template>/)
  const app = html.replace(english?.[0] ?? '', '').match(/<div id="app" data-prerender="([^"]+)"[^>]*>([\s\S]*)/)
  if (app?.[1] !== route || !hasHeading(app[2])) fail('missing or incorrect prerendered route')
  if (!english || !hasHeading(english[1])) fail('missing English heading')
  if (!html.includes('<base href="/"')) fail('missing root base URL')

  // The release process prefixes assets with the version directory. The
  // contents of that directory correspond to the same local dist/ tree.
  const refs = [...html.matchAll(/<(\w+)\b[^>]*?\s(?:src|href)="((?:\.\/|\/liquidglass-vue\/)[^"]+)"/g)]
  if (!refs.some(([, tag, ref]) => tag === 'script' && /\.js(?:[?#]|$)/.test(ref))) fail('missing entry script')
  if (!refs.some(([, tag, ref]) => tag === 'link' && /\.css(?:[?#]|$)/.test(ref))) fail('missing stylesheet')
  for (const [, , ref] of refs) {
    const asset = decodeURIComponent(ref.split(/[?#]/)[0]).replace(/^(?:\.\/|\/liquidglass-vue\/[^/]+\/)/, '')
    if (!statSync(join(root, asset), { throwIfNoEntry: false })?.isFile()) fail(`missing asset ${ref}`)
    assets.add(asset)
  }
}
if (errors.length) {
  console.error('[verify-static-build]\n' + errors.join('\n'))
  process.exit(1)
}
console.log(`[verify-static-build] ${routes.length} bilingual pages and ${assets.size} local assets OK.`)
