<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { Box, Check, ChevronDown, Languages, Menu, Moon, Search, Sun, X } from 'lucide-vue-next'
import { Select, SelectContent, SelectItem, SelectLabel, SelectList, SelectTrigger, SelectValue } from '@ui-sdk/vue/select'
import { useRoute, useRouter } from 'vue-router'
import { DEMO_SURFACE } from './example-code'
import { GlassSurfaceProvider, GlassTabBar, GlassToaster, sweepFrom, sweepPage } from '../components'
import { catalog, matchesComponent } from './catalog'
import GitHubLink from './GitHubLink.vue'
import { locale, t, pagePath, sitePath } from './locale'
import SiteFooter from './SiteFooter.vue'
import SiteBrand from './SiteBrand.vue'
import SiteLight from './SiteLight.vue'
import { heroLive, heroVisible, playBrandIntro } from './brand-intro'
import { siteSweep } from './site-sweep'

const router = useRouter()
const route = useRoute()
const brand = ref<HTMLElement>()
const curtain = ref<HTMLElement>()
let stopIntro: (() => void) | undefined
const navItems = computed(() => [
  { section: 'home', value: sitePath('/'), label: t('首页', 'Home') },
  { section: 'components', value: sitePath('/components'), label: t('组件', 'Components') },
  { section: 'guide', value: sitePath('/guide'), label: t('快速开始', 'Quick start') },
  { section: 'playground', value: sitePath('/playground'), label: t('实验室', 'Playground') },
])
const activeNav = computed(() => pagePath(route.path) === '/' ? 'home' : route.meta.section)
const currentTab = computed(() => navItems.value.find(item => item.section === activeNav.value)?.value ?? null)
const searchDialog = ref<HTMLDialogElement>()
const searchInput = ref<HTMLInputElement>()
const searchList = ref<HTMLUListElement>()
const menuButton = ref<HTMLButtonElement>()
const mobileNav = ref<HTMLElement>()
const mobileOpen = ref(false)
const compactNav = ref(false)
watch(locale, (lang, _, cleanup) => {
  const narrow = window.matchMedia(lang === 'en' ? '(max-width: 1080px)' : '(max-width: 994px)')
  function sync() {
    compactNav.value = narrow.matches
    mobileOpen.value = false
  }
  sync()
  narrow.addEventListener('change', sync)
  cleanup(() => narrow.removeEventListener('change', sync))
}, { immediate: true })

// GlassTabBar only emits changes. Re-selecting a section from a detail page
// should still open its index. Pointer capture sends the click to the track
// after the bar has focused the destination button.
function openSectionIndex(event: MouseEvent) {
  const path = currentTab.value
  if (!path || route.fullPath === path || !(event.currentTarget instanceof HTMLElement)) return
  const current = event.currentTarget.querySelector('button[aria-current]')
  if (current && (event.target === current || document.activeElement === current)) void router.push(path)
}

const query = ref('')
const highlighted = ref(0)
const languageOptions = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en', label: 'English' },
]
const dark = ref(document.documentElement.classList.contains('dark'))
const themeLabel = computed(() => dark.value ? t('切换到日间模式', 'Switch to light mode') : t('切换到夜间模式', 'Switch to dark mode'))
let themeChanging = false

watch(dark, value => {
  const theme = value ? 'dark' : 'light'
  document.documentElement.classList.toggle('dark', value)
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', theme)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
    getComputedStyle(document.documentElement).getPropertyValue('--page').trim())
  try { localStorage.setItem('liquidglass-vue-theme', theme) } catch {}
}, { immediate: true })

function toggleTheme(event: MouseEvent) {
  if (themeChanging || document.documentElement.hasAttribute('data-sweep')) return
  themeChanging = true
  const nextDark = !dark.value
  const change = () => {
    dark.value = nextDark
    themeChanging = false
    return nextTick()
  }
  const button = event.currentTarget
  if (button instanceof HTMLElement && sweepPage({
    ...sweepFrom(button, 'center'),
    work: Promise.resolve(),
    tune: siteSweep,
    change,
  })) return
  void change()
}

function changeLocale(value: string | null) {
  if ((value === 'zh-CN' || value === 'en') && value !== locale.value) {
    void router.push({ path: sitePath(pagePath(route.path), value), query: route.query, hash: route.hash })
  }
}

const results = computed(() => {
  const term = query.value.trim().toLowerCase()
  if (!term) return catalog.slice(0, 6)
  return catalog.filter(entry => matchesComponent(entry, term))
})
const activeResult = computed(() => results.value.length ? 'search-result-' + highlighted.value : undefined)

function leaveNavigation(event: FocusEvent) {
  const next = event.relatedTarget
  if (mobileOpen.value && next instanceof Node && next !== menuButton.value && !mobileNav.value?.contains(next)) {
    mobileOpen.value = false
  }
}

function openSearch() {
  if (searchDialog.value?.open) return
  mobileOpen.value = false
  highlighted.value = 0
  query.value = ''
  searchDialog.value?.showModal()
  searchInput.value?.focus()
}
function closeSearch() { searchDialog.value?.close() }
function selectResult(slug: string) {
  closeSearch()
  void router.push(sitePath('/components/' + slug))
}
async function searchKeys(event: KeyboardEvent) {
  const count = results.value.length
  if (!count || event.isComposing) return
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
  if (event.key === 'Escape' && mobileOpen.value) {
    mobileOpen.value = false
    menuButton.value?.focus()
  }
}
watch(query, () => {
  highlighted.value = 0
  if (searchList.value) searchList.value.scrollTop = 0
})
watch(() => route.path, () => {
  stopIntro?.()
  mobileOpen.value = false
})
onMounted(() => {
  if (pagePath(location.pathname) === '/' && !location.hash && brand.value && curtain.value) {
    stopIntro = playBrandIntro(brand.value, curtain.value)
  }
  window.addEventListener('keydown', shortcuts)
})
onUnmounted(() => {
  stopIntro?.()
  window.removeEventListener('keydown', shortcuts)
})
</script>

<template>
  <header class="site-header" :class="{ 'home-header': activeNav === 'home', 'over-hero': heroVisible }" data-sweep-above>
    <div class="page-wrap header-inner" @focusout="leaveNavigation">
      <div ref="curtain" class="brand-curtain" data-glass-skip aria-hidden="true" />
      <RouterLink class="wordmark" :to="sitePath('/')" :aria-label="t('LiquidGlass-Vue 首页', 'LiquidGlass-Vue home')">
        <span ref="brand" class="brand">
          <SiteBrand />
        </span>
      </RouterLink>
      <GlassTabBar v-if="!compactNav" class="site-nav" inline mode="text" :collapse-on-scroll="false"
        :surface="DEMO_SURFACE" :live="heroLive" :items="navItems" :model-value="currentTab" :label="t('主导航', 'Main navigation')"
        @update:model-value="router.push($event)" @click="openSectionIndex" />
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
        <button v-if="compactNav" ref="menuButton" class="header-button mobile-menu" type="button" aria-controls="mobile-nav"
          :aria-expanded="mobileOpen" :aria-label="mobileOpen ? t('关闭导航', 'Close navigation') : t('打开导航', 'Open navigation')" @click="mobileOpen = !mobileOpen">
          <X v-if="mobileOpen" :size="21" aria-hidden="true" /><Menu v-else :size="21" aria-hidden="true" />
        </button>
      </div>
      <nav v-if="compactNav" id="mobile-nav" ref="mobileNav" class="mobile-nav" :aria-label="t('主导航', 'Main navigation')" :data-open="mobileOpen">
        <RouterLink v-for="item in navItems" :key="item.section" :to="item.value" custom v-slot="{ href, navigate, isExactActive }">
          <a :href="href" :aria-current="activeNav === item.section ? (isExactActive ? 'page' : 'location') : undefined"
            @click="mobileOpen = false; navigate($event)">{{ item.label }}</a>
        </RouterLink>
      </nav>
    </div>
  </header>

  <SiteLight v-if="activeNav === 'home' || activeNav === 'components' || activeNav === 'guide'"
    :class="{ 'site-light-still': activeNav !== 'home' }" />
  <main id="main" tabindex="-1">
    <GlassSurfaceProvider :surface="DEMO_SURFACE">
      <RouterView />
    </GlassSurfaceProvider>
  </main>

  <SiteFooter />

  <dialog ref="searchDialog" class="site-search" :aria-label="t('搜索组件', 'Search components')" @click.self="closeSearch">
    <div class="search-shell">
      <div class="search-head">
        <Search :size="21" aria-hidden="true" />
        <input ref="searchInput" v-model="query" type="search" role="combobox" aria-autocomplete="list"
          aria-controls="search-results" :aria-expanded="!!results.length" :aria-activedescendant="activeResult"
          :placeholder="t('搜索名称，例如按钮、GlassCard…', 'Search by name, e.g. Button or GlassCard…')" :aria-label="t('组件名称', 'Component name')" @keydown="searchKeys" />
        <button type="button" :aria-label="t('关闭搜索', 'Close search')" @click="closeSearch"><X :size="19" aria-hidden="true" /></button>
      </div>
      <ul v-show="results.length" id="search-results" ref="searchList" class="search-results" role="listbox" :aria-label="t('搜索结果', 'Search results')">
        <li v-for="(entry, index) in results" :key="entry.slug" role="presentation">
          <RouterLink :id="'search-result-' + index" role="option" :aria-selected="index === highlighted" tabindex="-1"
            :to="sitePath('/components/' + entry.slug)" :class="{ 'search-highlight': index === highlighted }"
            @mousemove="highlighted = index" @click="closeSearch">
            <Box :size="17" aria-hidden="true" /><span>{{ t(entry.name, entry.englishName) }}</span><code>{{ entry.component }}</code>
          </RouterLink>
        </li>
      </ul>
      <p v-if="!results.length" class="search-empty" role="status">{{ t('没有找到匹配的组件。', 'No matching components.') }}</p>
      <div class="search-help"><span><kbd>↑</kbd> <kbd>↓</kbd> {{ t('切换', 'Navigate') }}</span><span><kbd>↵</kbd> {{ t('打开', 'Open') }}</span><span><kbd>Esc</kbd> {{ t('关闭', 'Close') }}</span></div>
    </div>
  </dialog>
  <GlassSurfaceProvider :surface="DEMO_SURFACE">
    <GlassToaster side="bottom" :title="t('通知', 'Notifications')" :pending-announcement="t('正在处理', 'Working')"
      :labels="{ close: t('关闭通知', 'Dismiss notification'), less: t('收起', 'Show less'), clear: t('清空', 'Clear') }" />
  </GlassSurfaceProvider>
</template>
