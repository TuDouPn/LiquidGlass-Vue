<script setup lang="ts">
import { locale, t, sitePath } from './locale'
import { computed, onBeforeUnmount, onMounted, onServerPrefetch, reactive, ref, shallowRef, watch } from 'vue'
import { ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, ChevronRight, FileText, Github } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import { componentGroups, categoryLabel, componentMarkdownPath } from './catalog'
import { loadPageDocs } from './page-docs'
import { componentExamples } from './component-examples'
import Contributors from './Contributors.vue'
import CodeBlock from './CodeBlock.vue'
import ExamplePanel from './ExamplePanel.vue'
import InstallCommand from './InstallCommand.vue'
import highlights from 'virtual:component-highlights'
import { componentImport } from './component-snippets'
import { repositoryUrl } from './repository'
import { GlassSwitch } from '../components'

const route = useRoute()
const base = import.meta.env.BASE_URL
const catalog = componentGroups.flatMap(group => group.items)
const index = computed(() => catalog.findIndex(item => item.slug === route.params.slug))
const entry = computed(() => catalog[index.value])
const docs = shallowRef<Awaited<ReturnType<typeof loadPageDocs>>>()
const docsFailed = ref(false)
function reload() { location.reload() }
if (import.meta.env.SSR) {
  onServerPrefetch(async () => { docs.value = await loadPageDocs(entry.value.slug) })
} else watch([entry, locale], async ([item, language], [previous], cleanup) => {
  let current = true
  cleanup(() => { current = false })
  // Keep the current page height during a language switch.
  if (item !== previous) docs.value = undefined
  docsFailed.value = false
  if (!item) return
  try {
    const page = await loadPageDocs(item.slug, language)
    if (current) docs.value = page
  } catch {
    if (current) {
      docs.value = undefined
      docsFailed.value = true
    }
  }
}, { immediate: true })
const sourceUrl = computed(() => {
  if (!entry.value) return undefined
  const file = entry.value.slug === 'sweep' ? 'upstream/glass-sweep.ts' : `${entry.value.component}.vue`
  return `${repositoryUrl}/blob/main/src/components/${file}`
})
const primary = computed(() => entry.value && componentExamples[entry.value.slug])
const previewQuick = reactive({ menu: false, select: false, sheet: false })
const swipeBackground = ref(false)
const swipePreview = computed(() => entry.value?.slug === 'swipe-list')
watch(swipePreview, () => { swipeBackground.value = false })
const tempoPreview = computed(() => {
  const slug = entry.value?.slug
  return slug === 'menu' || slug === 'select' || slug === 'sheet' ? slug : undefined
})
const previewProps = computed(() => swipePreview.value ? { animatedBackground: swipeBackground.value }
  : tempoPreview.value ? { quick: previewQuick[tempoPreview.value] } : undefined)
const examples = computed(() => {
  if (!entry.value) return []
  const slug = entry.value.slug
  const variant = {
    slug: slug + '-variants',
    title: docs.value?.example,
  }
  if (slug === 'menu') return [
    { slug: 'menu-sides', title: t('从四个方向展开', 'Open on any side') },
    variant,
    { slug: 'menu-toolbar', title: t('从按钮组展开', 'Open from a button group') },
  ]
  if (slug === 'slider') return [
    variant,
    { slug: 'slider-counter', title: t('独立数字滚轮', 'Standalone number reel') },
  ]
  const sizes = { slug: slug + '-sizes', title: t('小、中、大三种尺寸', 'Small, medium and large sizes') }
  if (slug === 'search') return [variant, sizes]
  if (slug === 'select') return [
    variant,
    sizes,
    { slug: 'select-uncontrolled', title: t('不绑定 v-model，重置时恢复默认选项', 'Reset to a default option without v-model') },
  ]
  return componentExamples[variant.slug] ? [variant] : []
})
const previous = computed(() => catalog[index.value - 1])
const next = computed(() => catalog[index.value + 1])
const updates = computed(() => docs.value?.updates ?? [])
const allSections = computed(() => [
  { id: 'installation', label: t('安装', 'Installation') },
  { id: 'usage', label: t('用途', 'Usage') },
  { id: 'examples', label: t('例子', 'Examples') },
  { id: 'api', label: t('API 参考', 'API reference') },
  { id: 'accessibility', label: t('可达性', 'Accessibility') },
  { id: 'changelog', label: t('更新日志', 'Changelog') },
] as const)
const sections = computed(() => allSections.value.filter(section => {
  if (section.id === 'examples') return examples.value.length > 0
  if (section.id === 'changelog') return updates.value.length > 0
  return true
}))
const activeSection = ref<(typeof allSections.value)[number]['id']>('installation')
const article = ref<HTMLElement>()
let frame = 0
let resizeObserver: ResizeObserver | undefined

const importCode = computed(() => entry.value ? componentImport(entry.value) : '')

function measureSection() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    const header = document.querySelector('header.site-header')?.getBoundingClientRect().bottom ?? 0
    // Short sections near the footer can share the same scroll position.
    const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1
    if (atEnd) {
      const target = sections.value.find(section => '#' + section.id === route.hash)
      const top = target && article.value?.querySelector('#' + target.id)?.getBoundingClientRect().top
      activeSection.value = target && top !== undefined && top >= header - 1 ? target.id : sections.value[sections.value.length - 1].id
      return
    }
    const visible = [...sections.value].reverse().find(({ id }) =>
      (article.value?.querySelector('#' + id)?.getBoundingClientRect().top ?? Infinity) <= header + 80)
    activeSection.value = visible?.id ?? 'installation'
  })
}

watch(() => [route.path, route.hash], measureSection, { flush: 'post' })
onMounted(() => {
  window.addEventListener('scroll', measureSection, { passive: true })
  window.addEventListener('resize', measureSection)
  resizeObserver = new ResizeObserver(measureSection)
  if (article.value) resizeObserver.observe(article.value)
  measureSection()
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', measureSection)
  window.removeEventListener('resize', measureSection)
  resizeObserver?.disconnect()
  cancelAnimationFrame(frame)
})

</script>

<template>
  <article v-if="entry && primary" id="component-top" ref="article" class="docs-article">
    <header class="docs-heading">
      <div class="breadcrumb"><RouterLink :to="sitePath('/components')">{{ t('组件', 'Components') }}</RouterLink><ChevronRight :size="14" aria-hidden="true" /><span>{{ categoryLabel(entry.category, locale === 'en') }}</span></div>
      <div class="page-head">
        <h1>{{ t(entry.name, entry.englishName) }}</h1>
        <code class="component-name">{{ entry.component }}</code>
        <p>{{ t(entry.description, entry.descriptionEn) }}</p>
      </div>
      <div class="docs-file-links">
        <a :href="base + componentMarkdownPath(entry.slug, locale === 'en', 'txt')">
          <FileText :size="16" aria-hidden="true" />
          Markdown
        </a>
        <a :href="sourceUrl" target="_blank" rel="noopener noreferrer">
          <Github :size="16" aria-hidden="true" />
          {{ t('查看源码', 'Source') }}
          <ArrowUpRight :size="14" aria-hidden="true" />
        </a>
      </div>
    </header>
    <aside class="docs-rail">
      <nav class="docs-toc" :aria-label="t('在本页', 'On this page')">
        <h2>{{ t('在本页', 'On this page') }}</h2>
        <ul>
          <li v-for="section in sections" :key="section.id">
            <RouterLink :to="{ path: route.path, hash: '#' + section.id }"
              :aria-current="activeSection === section.id ? 'location' : undefined"
              active-class="" exact-active-class="">{{ section.label }}</RouterLink>
          </li>
        </ul>
        <RouterLink class="docs-to-top" :to="{ path: route.path, hash: '#component-top' }">
          <ArrowUp :size="15" aria-hidden="true" /> {{ t('返回顶部', 'Back to top') }}
        </RouterLink>
      </nav>
      <Contributors />
    </aside>
    <div class="docs-body">
      <section class="docs-primary" :aria-label="t('主要预览', 'Main preview')">
        <ExamplePanel :key="entry.slug" v-bind="primary" :slug="entry.slug"
          :label="t('主要预览', 'Main preview')" :view-props="previewProps">
          <template v-if="tempoPreview || swipePreview" #controls>
            <GlassSwitch v-if="tempoPreview" v-model="previewQuick[tempoPreview]" size="sm" :label="t('快速开合', 'Quick')" class="example-quick-switch" />
            <GlassSwitch v-else v-model="swipeBackground" size="sm" :label="t('动态背景', 'Moving background')" class="example-quick-switch" />
          </template>
        </ExamplePanel>
      </section>
      <section id="installation" class="docs-section">
        <h2>{{ t('安装', 'Installation') }}</h2>
        <p>{{ t('在 Vue 项目中运行以下命令安装 LiquidGlass-Vue。', 'Run this command in your Vue project to install LiquidGlass-Vue.') }}</p>
        <InstallCommand :highlights="highlights" />
      </section>
      <section id="usage" class="docs-section">
        <h2>{{ t('用途', 'Usage') }}</h2>
        <p v-if="docs">{{ docs.use }}</p>
        <button v-else-if="docsFailed" type="button" class="text-link" @click="reload">
          {{ t('文档加载失败，重新加载', 'Documentation failed to load. Reload') }}
        </button>
        <p v-else role="status">{{ t('正在加载文档…', 'Loading documentation…') }}</p>
        <RouterLink v-if="entry.slug === 'sheet' || entry.slug === 'card'" class="text-link" :to="sitePath('/playground')">
          {{ t('在玻璃实验室调节材质', 'Tune the material in the playground') }}
        </RouterLink>
        <CodeBlock :code="importCode" language="typescript" :highlights="highlights" />
      </section>
      <section v-if="examples.length" id="examples" class="docs-section">
        <h2>{{ t('例子', 'Examples') }}</h2>
        <div v-for="demo in examples" :key="demo.slug" class="docs-example">
          <h3 v-if="demo.title" class="docs-example-title">{{ demo.title }}</h3>
          <ExamplePanel v-bind="componentExamples[demo.slug]" :slug="entry.slug" :label="demo.title ?? t('例子预览', 'Example preview')"
            :defer-preview="demo.slug === 'input-variants'" />
        </div>
        <p v-if="entry.slug === 'button'">{{ t('每行对比一个属性。按住一枚开启拉动的按钮，再移向同一行的相邻按钮，可以观察玻璃形变。', 'Each row compares one property. Hold a draggable button and move it toward its neighbor to see the glass deform.') }}</p>
        <a v-if="entry.slug === 'radio'" class="docs-source" :href="repositoryUrl + '/pull/7'">
          {{ t('查看十万的贡献', 'View the contribution by @zhl2360074342') }} <ArrowUpRight :size="14" aria-hidden="true" />
        </a>
        <a v-else-if="entry.slug !== 'tab-bar' && entry.slug !== 'menu' && entry.slug !== 'thinking-orbs'" class="docs-source" :href="'https://liquidglass.onemorethink.dev/docs/' + entry.slug">
          {{ t('查看原版示例', 'View original example') }} <ArrowUpRight :size="14" aria-hidden="true" />
        </a>
      </section>
      <section id="api" class="docs-section">
        <h2>{{ t('API 参考', 'API reference') }}</h2>
        <div class="api-table">
          <table><thead><tr><th scope="col">{{ t('名称', 'Name') }}</th><th scope="col">{{ t('类型', 'Type') }}</th><th scope="col">{{ t('说明', 'Description') }}</th></tr></thead>
            <tbody><tr v-for="row in docs?.api" :key="row[0]"><th scope="row"><code>{{ row[0] }}</code></th><td><code>{{ row[1] }}</code></td><td>{{ row[2] }}</td></tr></tbody>
          </table>
        </div>
      </section>
      <section id="accessibility" class="docs-section">
        <h2>{{ t('可达性', 'Accessibility') }}</h2>
        <ul class="docs-accessibility">
          <li v-for="note in docs?.accessibility" :key="note">{{ note }}</li>
        </ul>
      </section>
      <section v-if="updates.length" id="changelog" class="docs-section">
        <h2>{{ t('更新日志', 'Changelog') }}</h2>
        <ol class="component-updates">
          <li v-for="update in updates" :key="update.key">
            <time :datetime="update.date">{{ new Date(update.date).toLocaleDateString(locale, { dateStyle: 'medium', timeZone: 'UTC' }) }}</time>
            <h3>{{ update.version === 'unreleased' ? t('待发布', 'Upcoming') : 'v' + update.version }} {{ update.title }}</h3>
            <p>{{ update.description }}</p>
          </li>
        </ol>
        <RouterLink class="text-link" :to="sitePath('/guide/changelog')">
          {{ t('查看全部更新', 'View all updates') }} <ArrowRight :size="16" aria-hidden="true" />
        </RouterLink>
      </section>
      <nav class="docs-neighbors" :aria-label="t('相邻组件', 'Adjacent components')">
        <RouterLink v-if="previous" :to="sitePath('/components/' + previous.slug)"><ArrowLeft :size="16" aria-hidden="true" /> {{ t(previous.name, previous.englishName) }}</RouterLink>
        <RouterLink v-if="next" :to="sitePath('/components/' + next.slug)">{{ t(next.name, next.englishName) }} <ArrowRight :size="16" aria-hidden="true" /></RouterLink>
      </nav>
    </div>
  </article>
  <section v-else class="listing">
    <header class="page-head"><h1>{{ t('组件不存在', 'Component not found') }}</h1><p>{{ t('你可以回到组件目录查找。', 'Browse the component catalog to find what you need.') }}</p></header>
    <RouterLink :to="sitePath('/components')" class="site-button button-primary">{{ t('查看全部组件', 'View all components') }}</RouterLink>
  </section>
</template>

<style scoped>
.docs-file-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

.docs-file-links a {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  color: var(--quiet);
  font-size: 14px;
}

.docs-file-links a:hover {
  border-color: var(--line-strong);
  background: var(--surface);
  color: var(--ink);
}

.component-updates { list-style: none; padding: 0; margin: 0 0 12px; }
.component-updates li { position: relative; padding-left: 22px; }
.component-updates li + li { margin-top: 22px; }
.component-updates li::before {
  content: '';
  position: absolute;
  top: 6px;
  left: 0;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--line-strong);
}
.component-updates li:first-child::before { background: var(--accent); }
.component-updates time { font: 14px/20px var(--mono); color: var(--quiet); }
.component-updates h3 { margin: 6px 0; font-size: 18px; line-height: 1.45; }
.component-updates p { line-height: 1.72; color: var(--quiet); }
#changelog .text-link { margin-left: 22px; min-height: 44px; }
</style>
