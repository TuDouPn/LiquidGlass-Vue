import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { homepage } from '../package.json'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { build, transformWithEsbuild, type Plugin } from 'vite'
import { componentPages } from './component-pages'
import { routePreload } from '../src/site/route-preload'
import type * as Renderer from '../src/site/prerender'

function escapeText(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
}

const languages = ['zh-CN', 'en'] as const
const robots = 'User-agent: *\nAllow: /\n\nSitemap: ' + homepage + 'sitemap.xml\n'
function sitemap(urls: string[]) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(url => '  <url><loc>' + escapeText(url) + '</loc></url>').join('\n') + '\n</urlset>\n'
}

// HTML is emitted at build time only. No production Node server or browser is
// needed. Keep the temporary SSR bundle outside dist and the published package.
export function prerender(): Plugin {
  let root: string, base: string
  return {
    name: 'site-prerender',
    enforce: 'post',
    configResolved(config) {
      root = config.root
      base = config.base
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next()
        const path = req.url?.split('?')[0]
        try {
          if (path === '/robots.txt') {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8')
            res.end(robots)
          } else if (path === '/sitemap.xml') {
            const { paths } = await server.ssrLoadModule('/src/site/routes.ts') as typeof import('../src/site/routes')
            const urls = languages.flatMap(lang => [...paths].map(p => new URL(lang === 'en' ? '/en' + p : p, homepage).href))
            res.setHeader('Content-Type', 'application/xml')
            res.end(sitemap(urls))
          } else if (path && /^\/social\/home-(zh-CN|en)\.jpg$/.test(path)) {
            res.setHeader('Content-Type', 'image/jpeg')
            res.end(await readFile(join(root, 'docs/assets', path.slice('/social/'.length))))
          } else next()
        } catch (error) {
          next(error)
        }
      })
    },
    generateBundle: {
      order: 'post',
      async handler(_, bundle) {
        const index = bundle['index.html']
        if (index?.type !== 'asset') throw new Error('Missing site entry')
        const template = String(index.source)
        const temp = await mkdtemp(join(root, '.site-ssr-'))
        try {
          // An absolute sentinel avoids import.meta.url file: paths for assets
          // in the temporary Node bundle. Restore the client base below.
          await build({
            configFile: false, root, publicDir: false, logLevel: 'error', base: '/__site_assets__/',
            plugins: [vue(), componentPages()],
            build: { ssr: 'src/site/prerender.ts', outDir: temp, rollupOptions: { output: { entryFileNames: 'render.mjs' } } },
          })
          const { paths, render }: typeof Renderer = await import(pathToFileURL(join(temp, 'render.mjs')).href)
          const paint = join(root, 'src/site/brand-paint.ts')
          const homeStyles = await readFile(join(root, 'src/site/prerender-home.css'), 'utf8')
          const intro = await transformWithEsbuild(await readFile(paint, 'utf8') + '\nstartPreview()', paint,
            { format: 'iife', minify: true, sourcemap: false })
          const urls: string[] = []
          for (const lang of languages) {
            this.emitFile({ type: 'asset', fileName: 'social/home-' + lang + '.jpg',
              source: await readFile(join(root, 'docs/assets/home-' + lang + '.jpg')) })
            for (const path of paths) {
              const { route, html: content, modules, head } = await render(path, lang)
              urls.push(head.canonical)
              const links = routePreload(bundle, modules, base)
              const tags = head.tags.map(({ tag, attrs }) => {
                const values = Object.entries(attrs).map(([k, v]) => k + '="' + escapeText(v) + '"')
                return '<' + tag + ' data-seo ' + values.join(' ') + '>'
              }).join('\n    ')
              const home = path === '/'
              const guard = home ? `<script>
                if(!['/','/en','/en/','/index.html'].includes(location.pathname)||location.hash.startsWith('#/'))
                  document.documentElement.setAttribute('data-skip-preview','')
                else if(!location.hash && matchMedia('(prefers-reduced-motion: no-preference)').matches)
                  document.documentElement.setAttribute('data-intro','')
              </script><style>${homeStyles}</style>` : ''
              const body = '<div id="app" data-prerender="' + route + '">' +
                content.replaceAll('/__site_assets__/', base).replace(/<(button|input)\b/g, '<$1 disabled') +
                '</div>' + (home ? '<script>' + intro.code + '</script>' : '')
              const html = template.replace('<html lang="zh-CN">', '<html lang="' + lang + '">')
                .replace(/<meta data-seo name="description"[^>]*>/, () => tags)
                .replace(/<title>.*?<\/title>/, () => guard + '<title>' + escapeText(head.title) + '</title>' +
                  '<script data-seo type="application/ld+json">' + head.structured + '</script>')
                .replace('</head>', () => links + '</head>')
                .replace('<div id="app"></div>', () => body)
              if (route === '/') index.source = html
              else this.emitFile({ type: 'asset', fileName: route.slice(1) + (home ? 'index' : '') + '.html', source: html })
            }
          }
          this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(urls) })
          this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots })
          this.info('Prerendered ' + urls.length + ' localized pages')
        } finally {
          await rm(temp, { recursive: true, force: true })
        }
      },
    },
  }
}
