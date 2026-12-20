<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ChevronDown, Search } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import { catalog, categoryLabel, componentGroups, matchesComponent } from './catalog'
import { locale, t } from './locale'

const route = useRoute()
const links = ref<HTMLElement>()
const toggle = ref<HTMLButtonElement>()
const mobileOpen = ref(false)
const query = ref('')
const term = computed(() => query.value.trim().toLowerCase())
const newComponents = new Set(['progress', 'sheet', 'tab-bar', 'swipe-list', 'thinking-orbs'])
const guides = [
  { to: '/guide/introduction', name: '简介', englishName: 'Introduction' },
  { to: '/guide', name: '安装与引入', englishName: 'Installation' },
  { to: '/guide/ai', name: 'AI 接入', englishName: 'For AI' },
  { to: '/guide/changelog', name: '更新日志', englishName: 'Changelog' },
]
const visibleGuides = computed(() => guides.filter(item =>
  item.name.toLowerCase().includes(term.value) || item.englishName.toLowerCase().includes(term.value)))
const groups = computed(() => componentGroups.map(({ category, items }) => ({
  category,
  items: items.filter(item => matchesComponent(item, term.value)),
})).filter(group => group.items.length))

function revealCurrentPage() {
  const nav = links.value
  const selected = nav?.querySelector('[aria-current="page"]')
  if (!nav || !nav.clientHeight || !selected || nav.scrollHeight <= nav.clientHeight) return

  const box = nav.getBoundingClientRect()
  const item = selected.getBoundingClientRect()
  if (item.bottom > box.bottom || item.top < box.top) {
    nav.scrollTop += item.top - box.top - (box.height - item.height) / 2
  }
}

function resetMenu() {
  mobileOpen.value = false
  query.value = ''
}

function searchKeys(event: KeyboardEvent) {
  if (event.isComposing) return
  if (event.key === 'Enter' && term.value) links.value?.querySelector('a')?.click()
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    links.value?.querySelector('a')?.focus()
  }
  if (event.key === 'Escape' && query.value) {
    event.preventDefault()
    event.stopPropagation()
    query.value = ''
  }
}

function closeMenu() {
  if (!mobileOpen.value) return
  resetMenu()
  toggle.value?.focus()
}

watch(() => route.path, resetMenu)
watch([() => route.path, mobileOpen, term, locale], () => {
  if (!term.value) revealCurrentPage()
  else if (links.value) links.value.scrollTop = 0
}, { flush: 'post' })
onMounted(revealCurrentPage)
</script>

<template>
  <div class="page-wrap docs-layout">
    <nav class="docs-nav" :aria-label="t('文档目录', 'Documentation menu')" @keydown.esc="closeMenu">
      <button ref="toggle" class="docs-nav-toggle" type="button" :aria-expanded="mobileOpen" aria-controls="docs-nav-links"
        @click="mobileOpen = !mobileOpen">{{ t('文档目录', 'Documentation menu') }} <ChevronDown :size="16" aria-hidden="true" /></button>
      <div id="docs-nav-links" class="docs-nav-links" :data-open="mobileOpen">
        <label class="docs-filter">
          <Search :size="17" aria-hidden="true" />
          <input v-model="query" type="search" :aria-label="t('筛选文档目录', 'Filter documentation')"
            :placeholder="t('搜索文档或组件', 'Search docs')" @keydown="searchKeys" />
        </label>
        <div ref="links" class="sidebar-scroll">
          <div v-if="visibleGuides.length" class="sidebar-group">
            <h2>{{ t('开始使用', 'Getting started') }}</h2>
            <RouterLink v-for="item in visibleGuides" :key="item.to" :to="item.to" @click="resetMenu">
              {{ t(item.name, item.englishName) }}
            </RouterLink>
          </div>
          <RouterLink v-if="!term" class="sidebar-all" to="/components">
            {{ t('全部组件', 'All components') }} <span>{{ catalog.length }}</span>
          </RouterLink>
          <div v-for="group in groups" :key="group.category" class="sidebar-group">
            <h2>{{ categoryLabel(group.category, locale === 'en') }}</h2>
            <RouterLink v-for="item in group.items" :key="item.slug" :to="'/components/' + item.slug" @click="resetMenu">
              {{ t(item.name, item.englishName) }}
              <small v-if="newComponents.has(item.slug)">{{ t('新', 'New') }}</small>
            </RouterLink>
          </div>
          <p v-if="!visibleGuides.length && !groups.length" role="status">{{ t('没有匹配的文档或组件', 'No matching pages') }}</p>
        </div>
      </div>
    </nav>
    <RouterView />
  </div>
</template>
