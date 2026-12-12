<script setup lang="ts">
import { locale, t } from './locale'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, ChevronRight, FileText, Github } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import { catalog, categoryLabel, componentMarkdownPath } from './catalog'
import { getComponentDocs } from './component-docs'
import { componentExamples } from './component-examples'
import CodeBlock from './CodeBlock.vue'
import ExamplePanel from './ExamplePanel.vue'
import InstallCommand from './InstallCommand.vue'
import { packageName } from './install'
import { repositoryUrl } from './repository'
import { GlassSwitch } from '../components'

const route = useRoute()
const base = import.meta.env.BASE_URL
const index = computed(() => catalog.findIndex(item => item.slug === route.params.slug))
const entry = computed(() => catalog[index.value])
const componentDocs = computed(() => getComponentDocs(t))
const docs = computed(() => entry.value && componentDocs.value[entry.value.slug])
const sourceUrl = computed(() => {
  if (!entry.value) return undefined
  const file = entry.value.slug === 'sweep' ? 'upstream/glass-sweep.ts' : `${entry.value.component}.vue`
  return `${repositoryUrl}/blob/main/src/components/${file}`
})
const primary = computed(() => entry.value && componentExamples[entry.value.slug])
const previewQuick = reactive({ menu: false, select: false })
const swipeBackground = ref(false)
const swipePreview = computed(() => entry.value?.slug === 'swipe-list')
watch(swipePreview, () => { swipeBackground.value = false })
const tempoPreview = computed(() => {
  const slug = entry.value?.slug
  return slug === 'menu' || slug === 'select' ? slug : undefined
})
const previewProps = computed(() => swipePreview.value ? { animatedBackground: swipeBackground.value }
  : tempoPreview.value ? { quick: previewQuick[tempoPreview.value] } : undefined)
const examples = computed(() => {
  if (!entry.value) return []
  const slug = entry.value.slug
  const variant = {
    slug: slug + '-variants',
    title: docs.value && 'example' in docs.value ? docs.value.example : undefined,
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
  return componentExamples[variant.slug] ? [variant] : []
})
const previous = computed(() => catalog[index.value - 1])
const next = computed(() => catalog[index.value + 1])
const allSections = computed(() => [
  { id: 'installation', label: t('安装', 'Installation') },
  { id: 'usage', label: t('用途', 'Usage') },
  { id: 'examples', label: t('例子', 'Examples') },
  { id: 'api', label: t('API 参考', 'API reference') },
  { id: 'accessibility', label: t('可达性', 'Accessibility') },
] as const)
const sections = computed(() => examples.value.length ? allSections.value : allSections.value.filter(section => section.id !== 'examples'))
const activeSection = ref<(typeof allSections.value)[number]['id']>('installation')
const article = ref<HTMLElement>()
let frame = 0
let resizeObserver: ResizeObserver | undefined

const importCode = computed(() => {
  const names = entry.value?.slug === 'sweep' ? 'sweepPage, sweepFrom'
    : entry.value?.slug === 'toast' ? 'GlassToaster, toast'
    : entry.value?.slug === 'menu' ? 'GlassMenu, GlassMenuTrigger, GlassMenuContent, GlassMenuItem'
    : entry.value?.component
  return `import { ${names} } from '${packageName}'\nimport '${packageName}/style.css'`
})

function measureSection() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    const threshold = (document.querySelector('header.site-header')?.getBoundingClientRect().bottom ?? 0) + 80
    const visible = [...sections.value].reverse().find(({ id }) =>
      (article.value?.querySelector('#' + id)?.getBoundingClientRect().top ?? Infinity) <= threshold)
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
  <article v-if="entry && docs && primary" id="component-top" ref="article" class="docs-article">
    <header class="docs-heading">
      <div class="breadcrumb"><RouterLink to="/components">{{ t('组件', 'Components') }}</RouterLink><ChevronRight :size="14" aria-hidden="true" /><span>{{ categoryLabel(entry.category, locale === 'en') }}</span></div>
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
    <div class="docs-body">
      <section class="docs-primary" :aria-label="t('主要预览', 'Main preview')">
        <ExamplePanel :key="entry.slug" v-bind="primary" :slug="entry.slug" :filename="entry.slug + '.vue'"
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
        <InstallCommand />
      </section>
      <section id="usage" class="docs-section">
        <h2>{{ t('用途', 'Usage') }}</h2>
        <p>{{ docs.use }}</p>
        <CodeBlock :code="importCode" language="typescript" />
      </section>
      <section v-if="examples.length" id="examples" class="docs-section">
        <h2>{{ t('例子', 'Examples') }}</h2>
        <div v-for="demo in examples" :key="demo.slug" class="docs-example">
          <h3 v-if="demo.title" class="docs-example-title">{{ demo.title }}</h3>
          <ExamplePanel v-bind="componentExamples[demo.slug]" :slug="entry.slug" :filename="demo.slug + '.vue'" :label="demo.title ?? t('例子预览', 'Example preview')" />
        </div>
        <p v-if="entry.slug === 'button'">{{ t('每行对比一个属性。按住一枚开启拉动的按钮，再移向同一行的相邻按钮，可以观察玻璃形变。', 'Each row compares one property. Hold a draggable button and move it toward its neighbor to see the glass deform.') }}</p>
        <a v-if="entry.slug !== 'menu'" class="docs-source" :href="'https://liquidglass.onemorethink.dev/docs/' + entry.slug">
          {{ t('查看原版示例', 'View original example') }} <ArrowUpRight :size="14" aria-hidden="true" />
        </a>
      </section>
      <section id="api" class="docs-section">
        <h2>{{ t('API 参考', 'API reference') }}</h2>
        <div class="api-table">
          <table><thead><tr><th scope="col">{{ t('名称', 'Name') }}</th><th scope="col">{{ t('类型', 'Type') }}</th><th scope="col">{{ t('说明', 'Description') }}</th></tr></thead>
            <tbody><tr v-for="row in docs.api" :key="row[0]"><th scope="row"><code>{{ row[0] }}</code></th><td><code>{{ row[1] }}</code></td><td>{{ row[2] }}</td></tr></tbody>
          </table>
        </div>
      </section>
      <section id="accessibility" class="docs-section">
        <h2>{{ t('可达性', 'Accessibility') }}</h2>
        <ul class="docs-accessibility">
          <li v-for="note in docs.accessibility" :key="note">{{ note }}</li>
        </ul>
      </section>
      <nav class="docs-neighbors" :aria-label="t('相邻组件', 'Adjacent components')">
        <RouterLink v-if="previous" :to="'/components/' + previous.slug"><ArrowLeft :size="16" aria-hidden="true" /> {{ t(previous.name, previous.englishName) }}</RouterLink>
        <RouterLink v-if="next" :to="'/components/' + next.slug">{{ t(next.name, next.englishName) }} <ArrowRight :size="16" aria-hidden="true" /></RouterLink>
      </nav>
    </div>
  </article>
  <section v-else class="listing">
    <header class="page-head"><h1>{{ t('组件不存在', 'Component not found') }}</h1><p>{{ t('你可以回到组件目录查找。', 'Browse the component catalog to find what you need.') }}</p></header>
    <RouterLink to="/components" class="site-button button-primary">{{ t('查看全部组件', 'View all components') }}</RouterLink>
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
</style>
