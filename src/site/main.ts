import { createApp, nextTick } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import { routes } from './routes'
import { updateHead } from './seo'
import App from './App.vue'
import { catalog } from './catalog'
import { languageOf, locale, pagePath, t } from './locale'
import '../components/upstream-utilities.css'
import './site.css'

// Old links encode the path, query and any section anchor in the fragment.
if (['/', '/index.html'].includes(location.pathname) && location.hash.startsWith('#/')) {
  const legacy = new URL('.' + location.hash.slice(1), location.origin)
  const routeKeys = new Set(legacy.searchParams.keys())
  for (const [key, value] of new URLSearchParams(location.search)) {
    if (!routeKeys.has(key)) legacy.searchParams.append(key, value)
  }
  history.replaceState(history.state, '', legacy.href)
} else if (location.pathname === '/index.html') {
  history.replaceState(history.state, '', '/' + location.search + location.hash)
}

const router = createRouter({
  history: createWebHistory('/'),
  routes,
  async scrollBehavior(to, from, saved) {
    // Section positions and the optional changelog depend on localized content.
    if (to.params.slug && (saved || to.hash)) {
      const entry = catalog.find(item => item.slug === to.params.slug)
      if (entry) {
        const { loadPageDocs } = await import('./page-docs')
        await loadPageDocs(entry.slug).catch(() => undefined)
        if (router.currentRoute.value !== to) return false
      }
    }
    await nextTick()
    if (to.params.slug && to.hash === '#changelog' && !document.getElementById('changelog')) return { top: 0 }
    if (saved) return saved
    if (to.hash) return { el: to.hash, top: 86 }
    if (to.path !== from.path || from.hash) return { top: 0 }
  },
})

router.afterEach((to, from, failure) => {
  if (failure) return
  locale.value = languageOf(to.path)
  if (!from.matched.length || to.path !== from.path) updateHead(to.path)
})

// Mount with the resolved route so the intro can measure the hero and deep
// links never render the home navigation while their chunks are loading.
const app = createApp(App).use(router)
const root = document.getElementById('app')!
function clearPreview() {
  if (root.dataset.prerender && pagePath(root.dataset.prerender) === '/') window.dispatchEvent(new Event('site-mount'))
  root.removeAttribute('data-prerender')
  root.removeAttribute('lang')
  document.documentElement.removeAttribute('data-skip-preview')
}
router.isReady().then(() => {
  // Keep the static document readable until this route can mount in one turn.
  clearPreview()
  app.mount(root)
  delete document.documentElement.dataset.brandTime
}, () => {
  clearPreview()
  const retry = document.createElement('button')
  retry.className = 'site-button button-primary'
  retry.textContent = t('页面加载失败，重新加载', 'Page failed to load. Reload')
  retry.onclick = () => location.reload()
  root.replaceChildren(retry)
})
