// The independently generated Markdown files enumerate every catalog entry.
// Checking only the HTML that happened to be emitted would miss absent pages.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..', 'dist')
const components = readdirSync(join(root, 'agent/components')).filter(file => file.endsWith('.md'))
if (!components.length) throw new Error('[verify-static-build] Missing component documentation.')
const read = file => readFileSync(join(root, file), 'utf8')
const pkg = JSON.parse(read('../package.json'))
const manifest = JSON.parse(read('agent/index.json'))
const origin = new URL(pkg.homepage).origin
const paths = [
  '/', '/components', '/playground', '/perf', '/guide', '/guide/introduction', '/guide/ai', '/guide/changelog',
  ...manifest.guides.map(g => new URL(g.urlZh).pathname),
  ...components.map(file => '/components/' + file.slice(0, -3)),
]
const routes = paths.flatMap(path => [path, '/en' + path])
const titles = new Set(), descriptions = new Set()
const assets = new Set()
const errors = []
const sitemap = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1])
if (sitemap.length !== routes.length || !routes.every(path => sitemap.includes(origin + path))) errors.push('sitemap does not match the site')
if (!read('robots.txt').includes('Sitemap: ' + pkg.homepage + 'sitemap.xml')) errors.push('missing sitemap in robots.txt')
if (manifest.version !== pkg.version || manifest.package !== pkg.name || manifest.components.length !== components.length) {
  errors.push('invalid agent manifest')
}
const full = read('llms-full.txt'), index = read('llms.txt')
for (const item of [...manifest.guides, ...manifest.components]) {
  for (const url of [item.docs, item.docsZh]) {
    const file = new URL(url).pathname.slice(1)
    if (!url.startsWith(pkg.homepage) || !index.includes(url) || !full.includes(read(file))) errors.push('missing agent reference ' + url)
  }
  for (const url of [item.demo ?? item.url, item.demoZh ?? item.urlZh]) {
    if (!sitemap.includes(url)) errors.push('unknown agent page ' + url)
  }
}
const hasHeading = body => body.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1].replace(/<[^>]+>/g, '').trim()
for (const route of routes) {
  const file = route.slice(1) + (route.endsWith('/') ? 'index' : '') + '.html'
  const path = join(root, file)
  const fail = message => errors.push(`dist/${file} — ${message}`)
  if (!statSync(path, { throwIfNoEntry: false })?.isFile()) {
    fail('missing page')
    continue
  }
  const html = readFileSync(path, 'utf8')
  const english = route.startsWith('/en/')
  const lang = english ? 'en' : 'zh-CN'
  const zh = english ? route.slice(3) : route
  const app = html.match(/<div id="app" data-prerender="([^"]+)"[^>]*>([\s\S]*)/)
  if (app?.[1] !== route || !hasHeading(app[2]) || !html.includes(`<html lang="${lang}">`)) fail('wrong locale or route')
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1]
  const description = html.match(/name="description" content="([^"]+)"/)?.[1]
  if (!title || titles.has(title)) fail('missing or duplicate title')
  if (!description || descriptions.has(description)) fail('missing or duplicate description')
  titles.add(title)
  descriptions.add(description)
  if (!html.includes(`rel="canonical" href="${origin + route}"`) || !html.includes(`property="og:url" content="${origin + route}"`)) fail('incorrect canonical or share URL')
  for (const [key, target] of [['zh-CN', zh], ['en', '/en' + zh], ['x-default', zh]]) {
    if (!html.includes(`hreflang="${key}" href="${origin + target}"`)) fail('incorrect language link ' + key)
  }
  const image = 'social/home-' + lang + '.jpg'
  if (!html.includes(`property="og:image" content="${pkg.homepage + image}"`) || !readFileSync(join(root, image)).length) fail('missing share image')
  const graph = JSON.parse(html.match(/<script data-seo type="application\/ld\+json">([^<]+)<\/script>/)?.[1] ?? '{}')['@graph']
  if (!graph || graph[0].version !== pkg.version || graph[1].url !== origin + route || graph[1].inLanguage !== lang) fail('invalid structured data')
  for (const [, link] of html.matchAll(/<a\b[^>]*? href="(\/[^"?#]*)/g)) {
    if (/^\/(?:agent|skills|liquidglass-vue)\/|^\/llms(?:-full)?\.txt$/.test(link)) continue
    if (!routes.includes(link) || english !== link.startsWith('/en/')) fail('invalid localized link ' + link)
  }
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
console.log(`[verify-static-build] ${routes.length} localized pages and ${assets.size} local assets OK.`)
