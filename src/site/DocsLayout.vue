<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { BookOpen, ChevronDown, Layers, MessagesSquare, MousePointerClick, Search, SlidersHorizontal } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import { guides as articles } from './guide-index'
import { categoryLabel, componentGroups, matchesComponent } from './catalog'
import { locale, pagePath, t, sitePath } from './locale'

const route = useRoute()
const links = ref<HTMLElement>()
const toggle = ref<HTMLButtonElement>()
const mobileOpen = ref(false)
const narrowScreen = import.meta.env.SSR ? null : window.matchMedia('(max-width: 900px)')
// Keep the full index in static HTML. On narrow screens prepare the interactive
// links outside the initial mount, or immediately if opened first.
const directoryReady = ref(!narrowScreen?.matches)
const query = ref('')
const term = computed(() => query.value.trim().toLowerCase())
const newComponents = new Set(['radio', 'sheet', 'tab-bar', 'swipe-list', 'thinking-orbs'])
const icons = { 操作: MousePointerClick, 展示: Layers, 表单: SlidersHorizontal, 反馈: MessagesSquare }
const guides = [
  { to: '/guide/introduction', name: '简介', englishName: 'Introduction' },
  { to: '/guide', name: '安装与引入', englishName: 'Installation' },
  { to: '/guide/ai', name: 'AI 接入', englishName: 'For AI' },
  { to: '/guide/changelog', name: '更新日志', englishName: 'Changelog' },
]

const groups = computed(() => [
  {
    id: 'guide', label: t('开始使用', 'Getting started'), icon: BookOpen,
    items: guides.filter(item => item.name.toLowerCase().includes(term.value) || item.englishName.toLowerCase().includes(term.value))
      .map(item => ({ to: item.to, label: t(item.name, item.englishName), isNew: false })),
  },
  {
    id: 'tech', label: t('技术指南', 'Technical guides'), icon: BookOpen,
    items: articles.filter(item => [...item.label, ...item.title, item.slug].some(text => text.toLowerCase().includes(term.value)))
      .map(item => ({ to: '/guide/' + item.slug, label: t(item.label[0], item.label[1]), isNew: false })),
  },
  ...componentGroups.map(({ category, items }) => ({
    id: category, label: categoryLabel(category, locale.value === 'en'), icon: icons[category],
    items: items.filter(item => matchesComponent(item, term.value)).map(item => ({
      to: '/components/' + item.slug, label: t(item.name, item.englishName), isNew: newComponents.has(item.slug),
    })),
  })),
].filter(group => group.items.length))
const activeGroup = computed(() => groups.value.find(group => group.items.some(item => item.to === pagePath(route.path))))
const collapsed = ref(new Set<string>())

function toggleGroup(id: string) {
  if (!collapsed.value.delete(id)) collapsed.value.add(id)
}

function revealCurrentPage() {
  const nav = links.value
  if (!nav || !nav.clientHeight) return
  if (term.value) {
    nav.scrollTop = 0
    return
  }
  const selected = nav.querySelector('.sidebar-items:not([inert]) [aria-current="page"]')
  if (!selected || nav.scrollHeight <= nav.clientHeight) return
  const box = nav.getBoundingClientRect()
  const item = selected.getBoundingClientRect()
  if (item.bottom > box.bottom || item.top < box.top) {
    nav.scrollTop += item.top - box.top - (box.height - item.height) / 2
  }
}

function searchKeys(event: KeyboardEvent) {
  if (event.isComposing) return
  if (event.key === 'Enter' && term.value) links.value?.querySelector('a')?.click()
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    links.value?.querySelector<HTMLElement>('button, a')?.focus()
  }
  if (event.key === 'Escape' && query.value) {
    event.preventDefault()
    event.stopPropagation()
    query.value = ''
  }
}

function resetMenu() {
  mobileOpen.value = false
  query.value = ''
}

function toggleMenu() {
  if (mobileOpen.value) return resetMenu()
  directoryReady.value = true
  mobileOpen.value = true
}

function resizeMenu() {
  if (!narrowScreen?.matches) directoryReady.value = true
  resetMenu()
}

function closeMenu() {
  if (!mobileOpen.value) return
  resetMenu()
  toggle.value?.focus()
}

watch(() => route.path, () => {
  resetMenu()
  if (activeGroup.value) collapsed.value.delete(activeGroup.value.id)
})
watch([() => route.path, mobileOpen, term, locale], revealCurrentPage, { flush: 'post' })
let observer: ResizeObserver | undefined
let idle: number | undefined
onMounted(() => {
  narrowScreen?.addEventListener('change', resizeMenu)
  if (!directoryReady.value && window.requestIdleCallback) {
    idle = window.requestIdleCallback(() => { directoryReady.value = true })
  }
  observer = new ResizeObserver(revealCurrentPage)
  observer.observe(links.value!)
})
onUnmounted(() => {
  narrowScreen?.removeEventListener('change', resizeMenu)
  if (idle !== undefined) window.cancelIdleCallback(idle)
  observer?.disconnect()
})
</script>

<template>
  <div class="page-wrap docs-layout">
    <nav class="docs-nav" :aria-label="t('文档目录', 'Documentation menu')" @keydown.esc="closeMenu">
      <button ref="toggle" class="docs-nav-toggle" type="button" :aria-expanded="mobileOpen" aria-controls="docs-nav-links"
        @click="toggleMenu">{{ t('文档目录', 'Documentation menu') }} <ChevronDown :size="16" aria-hidden="true" /></button>
      <div id="docs-nav-links" class="docs-nav-links" :data-open="mobileOpen">
        <label class="docs-filter">
          <Search :size="16" aria-hidden="true" />
          <input v-model="query" type="search" :aria-label="t('筛选文档目录', 'Filter documentation')"
            :placeholder="t('搜索文档或组件', 'Search docs')" @keydown="searchKeys" />
        </label>
        <div ref="links" class="sidebar-scroll">
          <div v-for="group in directoryReady ? groups : []" :key="group.id" class="sidebar-group" :class="{ 'is-current': activeGroup === group }">
            <h2 v-if="term" class="sidebar-title">
              <component :is="group.icon" :size="17" aria-hidden="true" />{{ group.label }}
            </h2>
            <button v-else type="button" class="sidebar-title" :aria-expanded="!collapsed.has(group.id)"
              :aria-controls="'links-' + group.id" @click="toggleGroup(group.id)">
              <component :is="group.icon" :size="17" aria-hidden="true" />{{ group.label }}
              <ChevronDown class="sidebar-chevron" :size="15" aria-hidden="true" />
            </button>
            <div :id="'links-' + group.id" class="sidebar-items" :inert="!term && collapsed.has(group.id)"
              @transitionend.self="activeGroup === group && revealCurrentPage()">
              <ul>
                <li v-for="item in group.items" :key="item.to">
                  <RouterLink :to="sitePath(item.to)" @click="collapsed.delete(group.id); resetMenu()">
                    {{ item.label }}
                    <small v-if="item.isNew">{{ t('新', 'New') }}</small>
                  </RouterLink>
                </li>
              </ul>
            </div>
          </div>
          <p v-if="directoryReady && !groups.length" role="status">{{ t('没有匹配的文档或组件', 'No matching pages') }}</p>
        </div>
      </div>
    </nav>
    <RouterView />
  </div>
</template>
