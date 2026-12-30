import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { compactShaders } from './scripts/compact-shaders'
import { agentDocs } from './scripts/agent-docs'
import { componentPages } from './scripts/component-pages'
import { prerender } from './scripts/prerender'

export default defineConfig({
  base: './',
  // Only the website is a dev entry. Benchmark HTML under perf/ has
  // separate dependencies and aliases, including React comparison builds.
  optimizeDeps: { entries: ['index.html'] },
  plugins: [vue(), tailwindcss(), compactShaders(), agentDocs(), componentPages(), prerender()],
  build: {
    rollupOptions: {
      output: {
        // Merge tiny shared modules while keeping each route, example and
        // raw source independent. Include the Vue SFC script submodules.
        onlyExplicitManualChunks: true,
        experimentalMinChunkSize: 6144,
        manualChunks(id) {
          if (id.startsWith('\0virtual:docs-')) return id.slice('\0virtual:'.length)
          const example = id.match(/\/src\/site\/examples\/([^/]+)\.vue(\?raw|\?vue.*)?$/)
          if (example) return example[1] + (example[2] === '?raw' ? '-source' : '-preview')
          return id.match(/\/src\/site\/(\w+View|DocsLayout)\.vue(?:\?vue.*)?$/)?.[1]
        },
      },
    },
  },
})
