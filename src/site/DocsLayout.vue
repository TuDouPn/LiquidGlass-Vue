<script setup lang="ts">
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
    <nav ref="sidebar" class="docs-nav" aria-label="文档目录">
      <button class="docs-nav-toggle" type="button" :aria-expanded="mobileOpen" aria-controls="docs-nav-links"
        @click="mobileOpen = !mobileOpen">文档目录 <ChevronDown :size="16" aria-hidden="true" /></button>
      <div id="docs-nav-links" class="docs-nav-links" :data-open="mobileOpen">
        <div class="sidebar-group sidebar-guide">
          <h2>开始使用</h2>
          <RouterLink to="/guide/introduction"><span>简介</span><small lang="en">Introduction</small></RouterLink>
          <RouterLink to="/guide"><span>安装与引入</span><small lang="en">Installation</small></RouterLink>
        </div>
        <div class="sidebar-group sidebar-components">
          <h2><RouterLink to="/components">全部组件（{{ catalog.length }}）</RouterLink></h2>
          <RouterLink v-for="item in catalog" :key="item.slug" :to="'/components/' + item.slug">
            <span lang="en">{{ item.englishName }}</span><small>{{ item.name }}</small>
          </RouterLink>
        </div>
      </div>
    </nav>
    <RouterView />
  </div>
</template>
