// Build entry only. Render the same router views as the client without starting
// the header widgets, glass renderers or network-dependent parts of the app.
import { createSSRApp, h } from 'vue'
import { renderToString, type SSRContext } from 'vue/server-renderer'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { routes } from './routes'
import { pageHead } from './seo'
export { paths } from './routes'
import { locale, t, sitePath, pagePath } from './locale'
import SiteBrand from './SiteBrand.vue'

const router = createRouter({ history: createMemoryHistory(), routes })
function shell() {
  const home = pagePath(router.currentRoute.value.path) === '/'
  return [
    h('header', { class: ['site-header', home && 'home-header over-hero'] }, [
      h('div', { class: 'page-wrap header-inner' }, [
        home && h('div', { class: 'brand-curtain', 'aria-hidden': 'true' }),
        h('a', { class: 'wordmark', href: sitePath('/') }, [
          h('span', { class: 'brand' }, [h(SiteBrand)]),
        ]),
        h('nav', { class: 'static-nav' }, [
          h('a', { href: sitePath('/components') }, t('组件', 'Components')),
          h('a', { href: sitePath('/guide') }, t('快速开始', 'Quick start')),
          h('a', { href: sitePath('/playground') }, t('实验室', 'Playground')),
        ]),
      ]),
    ]),
    h('main', { id: 'main' }, [h(RouterView)]),
  ]
}

// Serialize the two renders. The site's locale and route are shared refs.
export async function render(path: string, language: typeof locale.value) {
  locale.value = language
  const route = sitePath(path, language)
  await router.push(route)
  const app = createSSRApp({ render: shell }).use(router)
  const context: SSRContext = {}
  const html = await renderToString(app, context)
  const head = pageHead(route)
  if (!html.includes('<h1') || router.currentRoute.value.path !== route) {
    throw new Error('Missing prerendered content for ' + path)
  }
  return { html, head, route, modules: context.modules as Set<string> }
}
