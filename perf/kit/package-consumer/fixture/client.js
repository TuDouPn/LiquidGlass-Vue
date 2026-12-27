import { createSSRApp, nextTick } from 'vue'
import '@thegw/liquidglass-vue/style.css'
import App from './App.vue'

const select = id => document.querySelector(id)
const track = ['main', '#inc', '#inc canvas', '[data-slot=slider-track] canvas', '[role=slider]',
  '[data-slot=select-trigger]', '[data-glass-accordion-item]', 'output']
const original = track.map(select)
const ids = original.map(el => el?.id)
const warnings = []
const app = createSSRApp(App)
app.config.warnHandler = message => warnings.push(message)
app.mount('#app')
nextTick(() => {
  window.hydration = { warnings, ids, state: select('output')?.textContent,
    replaced: track.filter((selector, i) => !original[i] || original[i] !== select(selector) || ids[i] !== original[i].id) }
})
