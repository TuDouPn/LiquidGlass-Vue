<script setup lang="ts">
import { locale, t } from './locale'
import { nextTick, onMounted, ref, watch } from 'vue'
import { ChevronDown } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import { catalog } from './catalog'

const route = useRoute()
const sidebar = ref<HTMLElement>()
const mobileOpen = ref(false)

async function revealCurrentPage() {
  await nextTick()
  const nav = sidebar.value
  const selected = nav?.querySelector('[aria-current="page"]')
  if (!nav || !selected || nav.scrollHeight <= nav.clientHeight) return

  const box = nav.getBoundingClientRect()
  const item = selected.getBoundingClientRect()
  if (item.bottom > box.bottom) nav.scrollTop += item.bottom - box.bottom + 12
  else if (item.top < box.top) nav.scrollTop -= box.top - item.top + 12
}

watch(() => route.path, () => {
  mobileOpen.value = false
  void revealCurrentPage()
})
onMounted(revealCurrentPage)
</script>

<template>
  <div class="page-wrap docs-layout">
    <nav ref="sidebar" class="docs-nav" :aria-label="t('文档目录', 'Documentation menu')">
      <button class="docs-nav-toggle" type="button" :aria-expanded="mobileOpen" aria-controls="docs-nav-links"
        @click="mobileOpen = !mobileOpen">{{ t('文档目录', 'Documentation menu') }} <ChevronDown :size="16" aria-hidden="true" /></button>
      <div id="docs-nav-links" class="docs-nav-links" :data-open="mobileOpen">
        <div class="sidebar-group sidebar-guide">
          <h2>{{ t('开始使用', 'Getting started') }}</h2>
          <RouterLink to="/guide/introduction"><span>{{ t('简介', 'Introduction') }}</span><small v-if="locale === 'zh-CN'" lang="en">Introduction</small></RouterLink>
          <RouterLink to="/guide"><span>{{ t('安装与引入', 'Installation') }}</span><small v-if="locale === 'zh-CN'" lang="en">Installation</small></RouterLink>
          <RouterLink to="/guide/ai"><span>{{ t('AI 接入', 'For AI') }}</span><small v-if="locale === 'zh-CN'" lang="en">For AI</small></RouterLink>
          <RouterLink to="/guide/changelog"><span>{{ t('更新日志', 'Changelog') }}</span><small v-if="locale === 'zh-CN'" lang="en">Changelog</small></RouterLink>
        </div>
        <div class="sidebar-group sidebar-components">
          <h2><RouterLink to="/components">{{ t('全部组件（', 'All components (') }}{{ catalog.length }}{{ t('）', ')') }}</RouterLink></h2>
          <RouterLink v-for="item in catalog" :key="item.slug" :to="'/components/' + item.slug"
            :class="{ 'sidebar-has-new': item.slug === 'swipe-list' || item.slug === 'thinking-orbs' }">
            <span lang="en">{{ item.englishName }}</span><small v-if="locale === 'zh-CN'">{{ item.name }}</small>
            <small v-if="item.slug === 'swipe-list' || item.slug === 'thinking-orbs'" class="sidebar-new" lang="en">NEW</small>
          </RouterLink>
        </div>
      </div>
    </nav>
    <RouterView />
  </div>
</template>
