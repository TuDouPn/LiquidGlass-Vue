import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

process.chdir(fileURLToPath(new URL('../../../', import.meta.url)))
await build({
  mode: process.argv.includes('--test') ? 'test' : 'production',
  configFile: false,
  publicDir: false,
  plugins: [vue(), tailwindcss()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    target: 'es2020',
    outDir: 'uni-app/src/static/roam',
    lib: {
      entry: 'scripts/uni/roam/main.js', name: 'GlassRoam', formats: ['iife'],
      fileName: () => 'app.js', cssFileName: 'app',
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
