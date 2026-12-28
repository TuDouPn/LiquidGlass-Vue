// Build entry only. Render the same router views as the client without starting
// the header widgets, glass renderers or network-dependent parts of the app.
import { createSSRApp, h } from 'vue'
import { renderToString, type SSRContext } from 'vue/server-renderer'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { routes, pageTitle } from './routes'
import { catalog } from './catalog'
import { locale, t } from './locale'
import SiteBrand from './SiteBrand.vue'

const router = createRouter({ history: createMemoryHistory(), routes })
export const paths = new Set([
  ...router.getRoutes().filter(r => !r.redirect && !r.path.includes(':')).map(r => r.path),
  ...catalog.map(entry => '/components/' + entry.slug),
])

function shell() {
  const home = router.currentRoute.value.path === '/'
  return [
    h('header', { class: ['site-header', home && 'home-header over-hero'] }, [
      h('div', { class: 'page-wrap header-inner' }, [
        home && h('div', { class: 'brand-curtain', 'aria-hidden': 'true' }),
        h('a', { class: 'wordmark', href: '/' }, [
          h('span', { class: 'brand' }, [h(SiteBrand)]),
        ]),
        h('nav', { class: 'static-nav' }, [
          h('a', { href: '/components' }, t('组件', 'Components')),
          h('a', { href: '/guide' }, t('快速开始', 'Quick start')),
          h('a', { href: '/playground' }, t('实验室', 'Playground')),
        ]),
      ]),
    ]),
    h('main', { id: 'main' }, [h(RouterView)]),
  ]
}

// Serialize the two renders. The site's locale and route are shared refs.
export async function render(path: string, language: typeof locale.value) {
  locale.value = language
  await router.push(path)
  const app = createSSRApp({ render: shell }).use(router)
  const context: SSRContext = {}
  const html = await renderToString(app, context)
  const title = pageTitle(router.currentRoute.value)
  if (!html.includes('<h1') || router.currentRoute.value.path !== path) {
    throw new Error('Missing prerendered content for ' + path)
  }
  return { html, title, modules: context.modules as Set<string> }
}
