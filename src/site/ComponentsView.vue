<script setup lang="ts">
import { locale, t, sitePath } from './locale'
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { Box, Search } from 'lucide-vue-next'
import { GlassSearch, GlassTabs } from '../components'
import { catalog, categories, categoryLabel } from './catalog'
import ShowcaseCard from './ShowcaseCard.vue'

const enteringWithSweep = import.meta.env.SSR || document.documentElement.hasAttribute('data-sweep')
const catalogElement = ref<HTMLElement>()
const toolsReady = ref(!enteringWithSweep)
const showAllPreviews = ref(false)
const mountedDemos = reactive(new Set<string>())
const categoryOptions = computed(() => categories.map(item => ({ value: item, label: categoryLabel(item, locale.value === 'en') })))
const category = ref<string | null>('全部')
const query = ref('')
const visible = computed(() => {
  const term = query.value.trim().toLocaleLowerCase()
  const selected = category.value ?? '全部'
  return catalog.filter(entry => (selected === '全部' || entry.category === selected)
    && [entry.name, entry.englishName, entry.component, entry.slug].some(text => text.toLocaleLowerCase().includes(term)))
})
const featured = computed(() => visible.value.find(entry => entry.slug === 'carousel'))
const tiles = computed(() => visible.value.filter(entry => entry !== featured.value))
const searchItems = computed(() => visible.value.map(entry => ({
  value: entry.slug,
  label: t(entry.name, entry.englishName),
  description: entry.component,
  keywords: [entry.name, entry.englishName, entry.component, entry.slug],
  icon: Box,
})))
const searchLayers = computed(() => [{ value: 'components', label: t('组件', 'Components'), items: searchItems.value }])

// Mount the visible demos in the sweep's destination. Show stills farther down.
// Mount interactive demos one at a time after scrolling settles.
const nearby = new Set<HTMLElement>()
let revealing = enteringWithSweep
let stages: IntersectionObserver | undefined
let deferredPreviews: IntersectionObserver | undefined
let sweep: MutationObserver | undefined
let frame = 0
let scrolling = 0

function scheduleMount() {
  if (revealing || scrolling || frame || (toolsReady.value && !nearby.size)) return
  frame = requestAnimationFrame(() => {
    frame = 0
    if (!toolsReady.value) toolsReady.value = true
    else {
      const stage = nearby.values().next().value
      if (!stage) return
      nearby.delete(stage)
      if (stage.dataset.stage) mountedDemos.add(stage.dataset.stage)
      stages?.unobserve(stage)
    }
    scheduleMount()
  })
}

function pauseMounts() {
  cancelAnimationFrame(frame)
  frame = 0
  window.clearTimeout(scrolling)
  scrolling = window.setTimeout(() => {
    scrolling = 0
    scheduleMount()
  }, 120)
}

function observeDeferredPreviews() {
  if (revealing || showAllPreviews.value) return
  if (typeof IntersectionObserver === 'undefined') {
    showAllPreviews.value = true
    return
  }
  deferredPreviews ??= new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting && entry.target.isConnected)) return
    showAllPreviews.value = true
    deferredPreviews?.disconnect()
  }, { rootMargin: '640px 0px' })
  deferredPreviews.disconnect()
  for (const stage of catalogElement.value?.querySelectorAll('[data-deferred-preview]') ?? []) {
    deferredPreviews.observe(stage)
  }
}

function observeStages() {
  stages?.disconnect()
  nearby.clear()
  for (const stage of catalogElement.value?.querySelectorAll<HTMLElement>('.showcase-card > [data-stage]') ?? []) {
    if (stage.dataset.stage && mountedDemos.has(stage.dataset.stage)) continue
    if (stages) stages.observe(stage)
    else nearby.add(stage)
  }
  observeDeferredPreviews()
  scheduleMount()
}

function mountFirstScreen() {
  const viewport = window.innerHeight
  const scrollBeforeNavigation = window.scrollY
  for (const stage of catalogElement.value?.querySelectorAll<HTMLElement>('.showcase-card > [data-stage]') ?? []) {
    const slug = stage.dataset.stage
    if (!slug) continue
    const bounds = stage.getBoundingClientRect()
    // The router scrolls this route to the top as the page changes.
    if (bounds.bottom + scrollBeforeNavigation > 0 && bounds.top + scrollBeforeNavigation < viewport) {
      mountedDemos.add(slug)
    }
  }
}

function afterSweep() {
  if (document.documentElement.hasAttribute('data-sweep')) return
  revealing = false
  sweep?.disconnect()
  observeDeferredPreviews()
  // Give a swipe that follows immediately after the transition the first frame.
  pauseMounts()
}

if (enteringWithSweep) {
  watch(visible, observeStages, { flush: 'post' })
  onMounted(() => {
    mountFirstScreen()
    if (typeof IntersectionObserver !== 'undefined') {
      stages = new IntersectionObserver(entries => {
        for (const { isIntersecting, target } of entries) {
          const stage = target as HTMLElement
          if (isIntersecting && stage.isConnected && stage.dataset.stage && !mountedDemos.has(stage.dataset.stage)) nearby.add(stage)
          else nearby.delete(stage)
        }
        scheduleMount()
      }, { rootMargin: '80px 0px' })
    }
    window.addEventListener('scroll', pauseMounts, { passive: true })
    window.addEventListener('touchstart', pauseMounts, { passive: true })
    sweep = new MutationObserver(afterSweep)
    sweep.observe(document.documentElement, { attributes: true, attributeFilter: ['data-sweep'] })
    observeStages()
    afterSweep()
  })
  onUnmounted(() => {
    stages?.disconnect()
    deferredPreviews?.disconnect()
    sweep?.disconnect()
    window.removeEventListener('scroll', pauseMounts)
    window.removeEventListener('touchstart', pauseMounts)
    cancelAnimationFrame(frame)
    window.clearTimeout(scrolling)
  })
}
</script>

<template>
  <!-- The demos and their backdrops scroll together. Refresh their reflections once scrolling settles. -->
  <section ref="catalogElement" class="listing component-catalog" aria-labelledby="catalog-title" data-glass-scroll="settled">
    <div class="page-wrap">
      <header class="page-head catalog-head">
        <h1 id="catalog-title">{{ t('组件', 'Components') }}</h1>
        <p>{{ t('在这里体验液态玻璃组件，打开组件文档查看 Vue 用法。', 'Try the liquid glass components here, then open their docs for Vue examples.') }}</p>
      </header>
      <div v-if="toolsReady" class="catalog-tools">
        <GlassTabs v-model="category" :options="categoryOptions" :label="t('组件分类', 'Component categories')" class="category-tabs" />
        <GlassSearch v-model="query" :layers="searchLayers" :label="t('按名称筛选组件', 'Filter components by name')" :placeholder="t('按名称筛选', 'Filter by name')"
          :empty="t('没有找到匹配的组件', 'No matching components')" class="catalog-search" :on-action="item => $router.push(sitePath('/components/' + item.value))" />
      </div>
      <div v-else class="catalog-tools" aria-hidden="true">
        <div class="category-tabs catalog-tab-preview">
          <span v-for="option in categoryOptions" :key="option.value">{{ option.label }}</span>
        </div>
        <div class="catalog-search catalog-search-preview"><Search :size="18" /> {{ t('按名称筛选', 'Filter by name') }}</div>
      </div>
      <ShowcaseCard v-if="featured" :entry="featured" featured :show-demo="!enteringWithSweep || mountedDemos.has(featured.slug)" />
      <div v-if="tiles.length" class="showcase-grid">
        <ShowcaseCard v-for="entry in tiles" :key="entry.slug" :entry="entry" :show-all-previews="showAllPreviews"
          :show-demo="!enteringWithSweep || mountedDemos.has(entry.slug)" />
      </div>
      <div v-if="!visible.length" class="catalog-empty" role="status">
        <p>{{ t('没有找到匹配的组件。', 'No matching components.') }}</p>
        <button type="button" class="text-link" @click="category = '全部'; query = ''">{{ t('清除筛选', 'Clear filters') }}</button>
      </div>
    </div>
  </section>
</template>
