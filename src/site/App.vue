<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { Box, Menu, Moon, Search, Sun, X } from 'lucide-vue-next'
import { useRoute, useRouter } from 'vue-router'
import { GlassToaster, sweepFrom, sweepPage } from '../components'
import { catalog } from './catalog'
import GitHubLink from './GitHubLink.vue'
import SiteFooter from './SiteFooter.vue'

const router = useRouter()
const route = useRoute()
const searchDialog = ref<HTMLDialogElement>()
const searchInput = ref<HTMLInputElement>()
const mobileOpen = ref(false)
const query = ref('')
const highlighted = ref(0)
const themeKey = 'liquidglass-vue-theme'
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')
let savedTheme: string | null = null
try { savedTheme = localStorage.getItem(themeKey) ?? localStorage.getItem('liuli-theme') } catch {}
let followsSystem = savedTheme !== 'light' && savedTheme !== 'dark'
const dark = ref(followsSystem ? systemTheme.matches : savedTheme === 'dark')
const themeLabel = computed(() => dark.value ? '切换到日间模式' : '切换到夜间模式')
let themeChanging = false

function applyTheme(value: boolean) {
  document.documentElement.classList.toggle('dark', value)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
    getComputedStyle(document.documentElement).getPropertyValue('--page').trim())
}
function toggleTheme(event: MouseEvent) {
  if (themeChanging || document.documentElement.hasAttribute('data-sweep')) return
  followsSystem = false
  themeChanging = true
  const nextDark = !dark.value
  const change = () => {
    dark.value = nextDark
    try { localStorage.setItem(themeKey, nextDark ? 'dark' : 'light') } catch {}
    themeChanging = false
    return nextTick()
  }
  const button = event.currentTarget
  if (button instanceof HTMLElement && sweepPage({
    ...sweepFrom(button, 'center'),
    work: Promise.resolve(),
    tune: { gather: 160, snap: 300, hold: 0.5, strike: 1 },
    change,
  })) return
  void change()
}

function syncSystemTheme(event: MediaQueryListEvent) {
  if (followsSystem) dark.value = event.matches
}
watch(dark, applyTheme, { immediate: true })

const results = computed(() => {
  const term = query.value.trim().toLocaleLowerCase()
  if (!term) return catalog.slice(0, 6)
  return catalog.filter(entry => [entry.name, entry.englishName, entry.component, entry.slug, entry.category].some(text => text.toLocaleLowerCase().includes(term)))
})

function openSearch() {
  if (searchDialog.value?.open) return
  mobileOpen.value = false
  query.value = ''
  searchDialog.value?.showModal()
  searchInput.value?.focus()
}
function closeSearch() { searchDialog.value?.close() }
function selectResult(slug: string) {
  closeSearch()
  void router.push('/components/' + slug)
}
async function searchKeys(event: KeyboardEvent) {
  const count = results.value.length
  if (!count) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    highlighted.value = (highlighted.value + (event.key === 'ArrowDown' ? 1 : -1) + count) % count
    await nextTick()
    document.getElementById('search-result-' + highlighted.value)?.scrollIntoView({ block: 'nearest' })
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    selectResult(results.value[highlighted.value].slug)
  }
}
function shortcuts(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    openSearch()
  }
  if (event.key === 'Escape') mobileOpen.value = false
}
watch(query, () => { highlighted.value = 0 })
watch(() => route.path, () => { mobileOpen.value = false })
onMounted(() => {
  window.addEventListener('keydown', shortcuts)
  systemTheme.addEventListener('change', syncSystemTheme)
})
onUnmounted(() => {
  window.removeEventListener('keydown', shortcuts)
  systemTheme.removeEventListener('change', syncSystemTheme)
})
</script>

<template>
  <header class="site-header" data-sweep-above>
    <div class="page-wrap header-inner">
      <RouterLink class="wordmark" to="/" aria-label="LiquidGlass-Vue 首页">LiquidGlass-Vue</RouterLink>
      <nav class="site-nav" aria-label="主导航" :data-open="mobileOpen">
        <RouterLink to="/" active-class="" exact-active-class="nav-active">首页</RouterLink>
        <RouterLink to="/components" :class="{ 'nav-active': route.meta.section === 'components' }"
          :aria-current="route.meta.section === 'components' ? 'location' : undefined">组件</RouterLink>
        <RouterLink to="/guide" :class="{ 'nav-active': route.meta.section === 'guide' }"
          :aria-current="route.meta.section === 'guide' ? 'location' : undefined">快速开始</RouterLink>
      </nav>
      <div class="header-actions">
        <button class="header-button" type="button" aria-label="搜索组件" title="搜索组件" @click="openSearch">
          <Search :size="18" aria-hidden="true" />
        </button>
        <button class="header-button" type="button" :aria-label="themeLabel" :title="themeLabel" @click="toggleTheme">
          <Moon v-if="dark" :size="18" aria-hidden="true" /><Sun v-else :size="18" aria-hidden="true" />
        </button>
        <GitHubLink />
        <button class="header-button mobile-menu" type="button" :aria-expanded="mobileOpen" :aria-label="mobileOpen ? '关闭导航' : '打开导航'" @click="mobileOpen = !mobileOpen">
          <X v-if="mobileOpen" :size="21" aria-hidden="true" /><Menu v-else :size="21" aria-hidden="true" />
        </button>
      </div>
    </div>
  </header>

  <main id="main" tabindex="-1"><RouterView /></main>

  <SiteFooter />

  <dialog ref="searchDialog" class="site-search" aria-label="搜索组件" @click.self="closeSearch">
    <div class="search-shell">
      <div class="search-head">
        <Search :size="21" aria-hidden="true" />
        <input ref="searchInput" v-model="query" type="search" placeholder="搜索名称，例如按钮、GlassCard…" aria-label="组件名称" @keydown="searchKeys" />
        <button type="button" aria-label="关闭搜索" @click="closeSearch"><X :size="19" aria-hidden="true" /></button>
      </div>
      <ul v-if="results.length" class="search-results">
        <li v-for="(entry, index) in results" :id="'search-result-' + index" :key="entry.slug">
          <RouterLink :to="'/components/' + entry.slug" :class="{ 'search-highlight': index === highlighted }"
            @mouseenter="highlighted = index" @click="closeSearch">
            <Box :size="17" aria-hidden="true" /><span>{{ entry.name }}</span><code>{{ entry.component }}</code>
          </RouterLink>
        </li>
      </ul>
      <p v-else class="search-empty" role="status">没有找到匹配的组件。</p>
      <div class="search-help"><span><kbd>↑</kbd> <kbd>↓</kbd> 切换</span><span><kbd>↵</kbd> 打开</span><span><kbd>Esc</kbd> 关闭</span></div>
    </div>
  </dialog>
  <GlassToaster side="bottom" title="通知" />
</template>
