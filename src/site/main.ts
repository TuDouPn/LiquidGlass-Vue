import { createApp, nextTick } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import HomeView from './HomeView.vue'
import ComponentsView from './ComponentsView.vue'
import ComponentView from './ComponentView.vue'
import GuideView from './GuideView.vue'
import IntroductionView from './IntroductionView.vue'
import DocsLayout from './DocsLayout.vue'
import { catalog } from './catalog'
import '../components/upstream-utilities.css'
import './site.css'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: HomeView },
    { path: '/components', component: ComponentsView, meta: { title: '组件', section: 'components' } },
    {
      path: '/guide',
      component: DocsLayout,
      children: [
        { path: '', component: GuideView, meta: { title: '安装与引入', section: 'guide' } },
        { path: 'introduction', component: IntroductionView, meta: { title: '简介', section: 'guide' } },
        { path: '/components/:slug', component: ComponentView, meta: { section: 'components' } },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/components' },
  ],
  async scrollBehavior(to, from, saved) {
    await nextTick()
    if (saved) return saved
    if (to.hash) return { el: to.hash, top: 86 }
    if (to.path !== from.path || from.hash) return { top: 0 }
  },
})

router.afterEach(to => {
  const title = to.meta.title ?? catalog.find(entry => entry.slug === to.params.slug)?.name
  document.title = title ? title + ' · LiquidGlass-Vue' : 'LiquidGlass-Vue · Vue 3 液态玻璃组件库'
})

createApp(App).use(router).mount('#app')
