// Keep the same Vite entry, icons, styles and interactions as the tabs fixture.
// A serves the pre-change source tree with manual v-show panels.
import { resolve } from 'node:path'
import { readFileSync, existsSync } from 'node:fs'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'

const [output, snapshot] = process.argv.slice(2)
const root = resolve('perf/fixtures/tabs')
const source = resolve(snapshot ?? '.', 'src/components').replaceAll('\\', '/')
if (!existsSync(source + '/GlassTabBar.vue') || existsSync(output)) throw Error('Check source and output paths')
const fixture = readFileSync(new URL('fixture.js', import.meta.url), 'utf8')
await build({
  root, configFile: false,
  plugins: [{
    name: 'panel-fixture', enforce: 'pre',
    load(id) {
      if (id === root.replaceAll('\\', '/') + '/main.js') {
        return snapshot ? fixture.replace("import Panel from '@bar/GlassTabBarPanel.vue'", 'const Panel = null') : fixture
      }
    },
  }, vue(), tailwind()],
  resolve: { alias: { '@bar': source } },
  build: { outDir: resolve(output), emptyOutDir: false },
})
