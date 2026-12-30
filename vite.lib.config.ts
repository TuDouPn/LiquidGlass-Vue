import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { compactShaders } from './scripts/compact-shaders'

export default defineConfig({
  plugins: [vue(), tailwindcss(), compactShaders()],
  publicDir: false,
  build: {
    outDir: 'dist-lib',
    lib: { entry: 'src/components/index.ts', formats: ['es'] },
    rollupOptions: { external: [/^vue$/, /^@ui-sdk\//] },
  },
})
