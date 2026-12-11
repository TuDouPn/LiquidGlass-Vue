import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { agentDocs } from './scripts/agent-docs'

export default defineConfig({ base: './', plugins: [vue(), tailwindcss(), agentDocs()] })
