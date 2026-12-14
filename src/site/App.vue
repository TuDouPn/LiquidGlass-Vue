<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { Box, Check, ChevronDown, Languages, Menu, Moon, Search, Sun, X } from 'lucide-vue-next'
import { Select, SelectContent, SelectItem, SelectLabel, SelectList, SelectTrigger, SelectValue } from '@ui-sdk/vue/select'
import { useRoute, useRouter } from 'vue-router'
import { GlassLens, GlassToaster, sweepFrom, sweepPage } from '../components'
import { catalog, categoryLabel } from './catalog'
import GitHubLink from './GitHubLink.vue'
import { locale, t } from './locale'
import SiteFooter from './SiteFooter.vue'
import GlassMark from './GlassMark.vue'
import SiteLight from './SiteLight.vue'
import { playBrandIntro } from './brand-intro'

const router = useRouter()
const route = useRoute()
const brand = ref<HTMLElement>()
const curtain = ref<HTMLElement>()
let stopIntro: (() => void) | undefined
const navItems = [
  { section: 'home', to: '/', label: '首页', labelEn: 'Home' },
  { section: 'components', to: '/components', label: '组件', labelEn: 'Components' },
  { section: 'guide', to: '/guide', label: '快速开始', labelEn: 'Quick start' },
  { section: 'perf', to: '/perf', label: '测试', labelEn: 'Tests' },
]
const activeNav = computed(() => navItems.find(item => item.section === (route.path === '/' ? 'home' : route.meta.section))?.section ?? null)
const searchDialog = ref<HTMLDialogElement>()
const searchInput = ref<HTMLInputElement>()
const mobileOpen = ref(false)
const query = ref('')
const highlighted = ref(0)
const languageOptions = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en', label: 'English' },
]
const themeKey = 'liquidglass-vue-theme'
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')
let savedTheme: string | null = null
try { savedTheme = localStorage.getItem(themeKey) ?? localStorage.getItem('liuli-theme') } catch {}
let followsSystem = savedTheme !== 'light' && savedTheme !== 'dark'
const dark = ref(followsSystem ? systemTheme.matches : savedTheme === 'dark')
const themeLabel = computed(() => dark.value ? t('切换到日间模式', 'Switch to light mode') : t('切换到夜间模式', 'Switch to dark mode'))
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

function changeLocale(value: string | null) {
  if (value === 'zh-CN' || value === 'en') locale.value = value
}

const results = computed(() => {
  const term = query.value.trim().toLocaleLowerCase()
  if (!term) return catalog.slice(0, 6)
  return catalog.filter(entry => [entry.name, entry.englishName, entry.component, entry.slug, entry.category, categoryLabel(entry.category, locale.value === 'en')].some(text => text.toLocaleLowerCase().includes(term)))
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
watch(() => route.path, () => {
  stopIntro?.()
  mobileOpen.value = false
})
onMounted(() => {
  if (location.pathname === '/' && !location.hash && brand.value && curtain.value) {
    stopIntro = playBrandIntro(brand.value, curtain.value)
  }
  window.addEventListener('keydown', shortcuts)
  systemTheme.addEventListener('change', syncSystemTheme)
})
onUnmounted(() => {
  stopIntro?.()
  window.removeEventListener('keydown', shortcuts)
  systemTheme.removeEventListener('change', syncSystemTheme)
})
</script>

<template>
  <header class="site-header" data-sweep-above>
    <div class="page-wrap header-inner">
      <div ref="curtain" class="brand-curtain" aria-hidden="true" />
      <RouterLink class="wordmark" to="/" :aria-label="t('LiquidGlass-Vue 首页', 'LiquidGlass-Vue home')">
        <span ref="brand" class="brand">
          <GlassMark />
          <span class="brand-name">
            <span>LiquidGlass-Vue</span>
            <svg aria-hidden="true"><text y="50%" dy=".35em">LiquidGlass-Vue</text></svg>
          </span>
        </span>
      </RouterLink>
      <nav class="site-nav" :aria-label="t('主导航', 'Main navigation')" :data-open="mobileOpen">
        <GlassLens :value="activeNav" orientation="horizontal" :disabled="mobileOpen" />
        <RouterLink v-for="item in navItems" :key="item.section" :to="item.to" custom v-slot="{ href, navigate, isExactActive }">
          <a :href="href" :aria-current="activeNav === item.section ? (isExactActive ? 'page' : 'location') : undefined"
            @click="navigate">
            <span v-if="activeNav === item.section" class="site-nav-highlight" data-glass-highlight aria-hidden="true" />
            <span class="site-nav-label" data-glass-lens-skip>{{ t(item.label, item.labelEn) }}</span>
          </a>
        </RouterLink>
      </nav>
      <div class="header-actions">
        <Select :value="locale" :items="languageOptions" @value-change="changeLocale">
          <SelectLabel class="sr-only">{{ t('切换语言', 'Change language') }}</SelectLabel>
          <SelectTrigger class="header-button header-language" :title="t('切换语言', 'Change language')">
            <SelectValue class="sr-only" />
            <Languages :size="18" aria-hidden="true" />
            <ChevronDown :size="12" class="language-chevron" aria-hidden="true" />
          </SelectTrigger>
          <SelectContent class="language-menu" :side-offset="8">
            <SelectList>
              <SelectItem v-for="option in languageOptions" :key="option.value" :value="option.value" :lang="option.value">
                {{ option.label }}
                <Check v-if="locale === option.value" :size="15" aria-hidden="true" />
              </SelectItem>
            </SelectList>
          </SelectContent>
        </Select>
        <button class="header-button" type="button" :aria-label="t('搜索组件', 'Search components')" :title="t('搜索组件', 'Search components')" @click="openSearch">
          <Search :size="18" aria-hidden="true" />
        </button>
        <button class="header-button" type="button" :aria-label="themeLabel" :title="themeLabel" @click="toggleTheme">
          <Moon v-if="dark" :size="18" aria-hidden="true" /><Sun v-else :size="18" aria-hidden="true" />
        </button>
        <GitHubLink />
        <button class="header-button mobile-menu" type="button" :aria-expanded="mobileOpen" :aria-label="mobileOpen ? t('关闭导航', 'Close navigation') : t('打开导航', 'Open navigation')" @click="mobileOpen = !mobileOpen">
          <X v-if="mobileOpen" :size="21" aria-hidden="true" /><Menu v-else :size="21" aria-hidden="true" />
        </button>
      </div>
    </div>
  </header>

  <SiteLight v-if="activeNav === 'home' || activeNav === 'components' || activeNav === 'guide'"
    :class="{ 'site-light-still': route.path === '/components' }" />
  <main id="main" tabindex="-1"><RouterView /></main>

  <SiteFooter />

  <dialog ref="searchDialog" class="site-search" :aria-label="t('搜索组件', 'Search components')" @click.self="closeSearch">
    <div class="search-shell">
      <div class="search-head">
        <Search :size="21" aria-hidden="true" />
        <input ref="searchInput" v-model="query" type="search" :placeholder="t('搜索名称，例如按钮、GlassCard…', 'Search by name, e.g. Button or GlassCard…')" :aria-label="t('组件名称', 'Component name')" @keydown="searchKeys" />
        <button type="button" :aria-label="t('关闭搜索', 'Close search')" @click="closeSearch"><X :size="19" aria-hidden="true" /></button>
      </div>
      <ul v-if="results.length" class="search-results">
        <li v-for="(entry, index) in results" :id="'search-result-' + index" :key="entry.slug">
          <RouterLink :to="'/components/' + entry.slug" :class="{ 'search-highlight': index === highlighted }"
            @mouseenter="highlighted = index" @click="closeSearch">
            <Box :size="17" aria-hidden="true" /><span>{{ t(entry.name, entry.englishName) }}</span><code>{{ entry.component }}</code>
          </RouterLink>
        </li>
      </ul>
      <p v-else class="search-empty" role="status">{{ t('没有找到匹配的组件。', 'No matching components.') }}</p>
      <div class="search-help"><span><kbd>↑</kbd> <kbd>↓</kbd> {{ t('切换', 'Navigate') }}</span><span><kbd>↵</kbd> {{ t('打开', 'Open') }}</span><span><kbd>Esc</kbd> {{ t('关闭', 'Close') }}</span></div>
    </div>
  </dialog>
  <GlassToaster side="bottom" :title="t('通知', 'Notifications')" :labels="{ less: t('收起', 'Show less'), clear: t('清空', 'Clear') }" />
</template>
