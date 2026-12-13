import { uniBoundary } from './boundary.mjs'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

// Keep the renderer on the library's Vue version, independent of uni-app's compiler/runtime.
process.chdir(fileURLToPath(new URL('../../', import.meta.url)))
await build({
  configFile: false,
  publicDir: false,
  plugins: [uniBoundary(), vue(), tailwindcss()],
  // Keep Tailwind utility names and resets out of the host application's styles.
  css: {
    postcss: {
      plugins: [{
        postcssPlugin: 'glass-scope',
        Once(root) {
          root.walkRules(rule => {
            if (rule.parent.type === 'rule' || rule.parent.name === 'keyframes') return
            rule.selectors = rule.selectors.map(selector =>
              selector === ':root' || selector === ':host' ? '.lg-mount' : '.lg-mount ' + selector)
          })
        },
      }],
    },
  },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    target: 'es2020',
    outDir: 'uni-app/src/static/liquidglass',
    lib: { entry: 'scripts/uni/renderer.js', name: 'LiquidGlassUni', formats: ['iife'], fileName: () => 'renderer.js' },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
