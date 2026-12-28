import type { RouteRecordRaw } from 'vue-router'
import { catalog } from './catalog'
import { guides } from './guide-index'
import { sitePath, languageOf } from './locale'

const prefix = '/:language(en)?'
const pages: RouteRecordRaw[] = [
  { path: '/', component: () => import('./HomeView.vue') },
  { path: '/playground', component: () => import('./PlaygroundView.vue'), meta: { section: 'playground' } },
  { path: '/components', component: () => import('./ComponentsView.vue'), meta: { section: 'components' } },
  { path: '/perf', component: () => import('./PerfView.vue'), meta: { section: 'perf' } },
  {
    path: '/guide',
    component: () => import('./DocsLayout.vue'),
    children: [
      { path: '', component: () => import('./GuideView.vue'), meta: { section: 'guide' } },
      { path: 'introduction', component: () => import('./IntroductionView.vue'), meta: { section: 'guide' } },
      { path: 'ai', component: () => import('./AgentGuideView.vue'), meta: { section: 'guide' } },
      { path: 'changelog', component: () => import('./ChangelogView.vue'), meta: { section: 'guide' } },
      ...guides.map(guide => ({
        path: guide.slug, component: () => import('./TechnicalGuide.vue'),
        meta: { section: 'guide', guide: guide.slug },
      })),
      { path: prefix + '/components/:slug', component: () => import('./ComponentView.vue'), meta: { section: 'components' } },
    ],
  },
]
export const routes: RouteRecordRaw[] = [
  ...pages.map(record => ({ ...record, path: prefix + (record.path === '/' ? '' : record.path) })),
  { path: prefix + '/components/agent-orb', redirect: to => sitePath('/components/thinking-orbs', languageOf(to.path)) },
  { path: '/:pathMatch(.*)*', redirect: to => sitePath('/components', languageOf(to.path)) },
]

export const paths = new Set([
  ...pages.map(page => page.path),
  ...pages.flatMap(page => (page.children ?? []).filter(child => child.path && !child.path.startsWith('/'))
    .map(child => page.path + '/' + child.path)),
  ...catalog.map(entry => '/components/' + entry.slug),
])
