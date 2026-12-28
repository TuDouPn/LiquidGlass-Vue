import { mkdtemp, readFile, rm } from 'node:fs/promises'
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

// HTML is emitted at build time only. No production Node server or browser is
// needed. Keep the temporary SSR bundle outside dist and the published package.
export function prerender(): Plugin {
  let root: string, base: string
  return {
    name: 'site-prerender',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      root = config.root
      base = config.base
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
          for (const path of paths) {
            const zh = await render(path, 'zh-CN')
            const en = await render(path, 'en')
            const links = routePreload(bundle, zh.modules, base)
            const head = '<title>' + escapeText(zh.title) + '</title>'
            // Old hash links and SPA fallback responses can point at a
            // different route. Never show a home preview for a deep link.
            const guard = path === '/' ? `<script>
              if(!['/','/index.html'].includes(location.pathname)||location.hash.startsWith('#/'))
                document.documentElement.setAttribute('data-skip-preview','')
              else if(!location.hash && matchMedia('(prefers-reduced-motion: no-preference)').matches)
                document.documentElement.setAttribute('data-intro','')
            </script>
            <style>${homeStyles}</style>` : ''
            const body = [
              '<div id="app" data-prerender="' + path + '">',
              zh.html,
              '<template id="prerender-en" data-title="' + escapeText(en.title) + '">' + en.html + '</template>',
              '</div>',
              `<script>(()=>{const app=document.getElementById('app'),en=document.getElementById('prerender-en');
              if(document.documentElement.lang==='en'){document.title=en.dataset.title;app.lang='en';app.replaceChildren(en.content)}
              else en.remove()})()</script>`,
              path === '/' ? '<script>' + intro.code + '</script>' : '',
            ].join('').replaceAll('/__site_assets__/', base)
              .replace(/<(button|input)\b/g, '<$1 disabled')
            const html = template.replace(/<title>.*?<\/title>/, () => head)
              .replace('<title>', () => guard + '<title>')
              .replace('</head>', () => links + '</head>')
              .replace('<div id="app"></div>', () => body)
            if (path === '/') index.source = html
            else this.emitFile({ type: 'asset', fileName: path.slice(1) + '.html', source: html })
          }
          this.info('Prerendered ' + paths.size + ' routes in Chinese and English')
        } finally {
          await rm(temp, { recursive: true, force: true })
        }
      },
    },
  }
}
