import { createApp, nextTick, watch } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import HomeView from './HomeView.vue'
import ComponentsView from './ComponentsView.vue'
import ComponentView from './ComponentView.vue'
import GuideView from './GuideView.vue'
import IntroductionView from './IntroductionView.vue'
import AgentGuideView from './AgentGuideView.vue'
import ChangelogView from './ChangelogView.vue'
import PerfView from './PerfView.vue'
import DocsLayout from './DocsLayout.vue'
import { catalog } from './catalog'
import { locale, t } from './locale'
import '../components/upstream-utilities.css'
import './site.css'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: HomeView },
    { path: '/components', component: ComponentsView, meta: { title: '组件', titleEn: 'Components', section: 'components' } },
    { path: '/perf', component: PerfView, meta: { title: '测试', titleEn: 'Tests', section: 'perf' } },
    {
      path: '/guide',
      component: DocsLayout,
      children: [
        { path: '', component: GuideView, meta: { title: '安装与引入', titleEn: 'Installation', section: 'guide' } },
        { path: 'introduction', component: IntroductionView, meta: { title: '简介', titleEn: 'Introduction', section: 'guide' } },
        { path: 'ai', component: AgentGuideView, meta: { title: 'AI 接入', titleEn: 'For AI', section: 'guide' } },
        { path: 'changelog', component: ChangelogView, meta: { title: '更新日志', titleEn: 'Changelog', section: 'guide' } },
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

watch([router.currentRoute, locale], ([route]) => {
  const entry = catalog.find(item => item.slug === route.params.slug)
  const title = entry ? t(entry.name, entry.englishName) : locale.value === 'en' ? route.meta.titleEn : route.meta.title
  document.title = title ? title + ' · LiquidGlass-Vue' : t(
    'LiquidGlass-Vue · Vue 3 液态玻璃组件库',
    'LiquidGlass-Vue · Liquid glass components for Vue 3',
  )
}, { immediate: true })

createApp(App).use(router).mount('#app')
