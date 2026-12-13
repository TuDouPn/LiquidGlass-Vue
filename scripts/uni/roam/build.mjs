import { uniBoundary } from '../boundary.mjs'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

process.chdir(fileURLToPath(new URL('../../../', import.meta.url)))
const bench = process.argv.includes('--bench')
const ref = bench && process.argv.find(arg => arg.startsWith('--ref='))?.slice(6)
// Use identical fixtures and dependencies for both runs. Only the component library varies.
const revision = ref && execFileSync('git', ['rev-parse', '--verify', '--end-of-options', ref + '^{commit}'], {encoding:'utf8'}).trim()
await build({
  mode: bench || process.argv.includes('--test') ? 'test' : 'production',
  configFile: false,
  publicDir: false,
  plugins: [uniBoundary(revision), vue(), tailwindcss()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production'), __BENCH_REF__: JSON.stringify(revision || 'working-tree') },
  build: {
    target: 'es2020',
    outDir: 'uni-app/src/static/roam',
    lib: {
      entry: bench ? 'scripts/uni/perf/main.js' : 'scripts/uni/roam/main.js', name: 'GlassRoam', formats: ['iife'],
      fileName: () => 'app.js', cssFileName: 'app',
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
