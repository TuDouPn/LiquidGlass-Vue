import type { RouteLocationNormalizedLoaded, RouteRecordRaw } from 'vue-router'
import { catalog } from './catalog'
import { locale, t } from './locale'

export const routes: RouteRecordRaw[] = [
  { path: '/', component: () => import('./HomeView.vue') },
  { path: '/playground', component: () => import('./PlaygroundView.vue'), meta: { title: '玻璃实验室', titleEn: 'Glass Playground', section: 'playground' } },
  { path: '/components/agent-orb', redirect: '/components/thinking-orbs' },
  { path: '/components', component: () => import('./ComponentsView.vue'), meta: { title: '组件', titleEn: 'Components', section: 'components' } },
  { path: '/perf', component: () => import('./PerfView.vue'), meta: { title: '测试', titleEn: 'Tests', section: 'perf' } },
  {
    path: '/guide',
    component: () => import('./DocsLayout.vue'),
    children: [
      { path: '', component: () => import('./GuideView.vue'), meta: { title: '安装与引入', titleEn: 'Installation', section: 'guide' } },
      { path: 'introduction', component: () => import('./IntroductionView.vue'), meta: { title: '简介', titleEn: 'Introduction', section: 'guide' } },
      { path: 'ai', component: () => import('./AgentGuideView.vue'), meta: { title: 'AI 接入', titleEn: 'For AI', section: 'guide' } },
      { path: 'changelog', component: () => import('./ChangelogView.vue'), meta: { title: '更新日志', titleEn: 'Changelog', section: 'guide' } },
      { path: '/components/:slug', component: () => import('./ComponentView.vue'), meta: { section: 'components' } },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/components' },
]

export function pageTitle(route: RouteLocationNormalizedLoaded) {
  const entry = catalog.find(item => item.slug === route.params.slug)
  const title = entry ? t(entry.name, entry.englishName) : locale.value === 'en' ? route.meta.titleEn : route.meta.title
  return title ? title + ' · LiquidGlass-Vue' : t(
    'LiquidGlass-Vue · Vue 3 液态玻璃组件库',
    'LiquidGlass-Vue · Liquid glass components for Vue 3',
  )
}
