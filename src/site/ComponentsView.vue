<script setup lang="ts">
import { computed, ref } from 'vue'
import { Box } from 'lucide-vue-next'
import { GlassSearch, GlassTabs } from '../components'
import { catalog, categories } from './catalog'
import ShowcaseCard from './ShowcaseCard.vue'

const categoryOptions = categories.map(item => ({ value: item, label: item }))
const category = ref<string | null>('全部')
const query = ref('')
const visible = computed(() => {
  const term = query.value.trim().toLocaleLowerCase()
  const selected = category.value ?? '全部'
  return catalog.filter(entry => (selected === '全部' || entry.category === selected)
    && [entry.name, entry.englishName, entry.component, entry.slug].some(text => text.toLocaleLowerCase().includes(term)))
})
const searchItems = computed(() => visible.value.map(entry => ({
  value: entry.slug,
  label: entry.name,
  description: entry.component,
  keywords: [entry.englishName, entry.component, entry.slug],
  icon: Box,
})))
</script>

<template>
  <section class="page-wrap listing">
    <header class="page-head"><h1>组件</h1><p>浏览玻璃组件与页面过渡，打开任意条目查看 Vue 用法。</p></header>
    <div class="catalog-tools">
      <GlassTabs v-model="category" :options="categoryOptions" label="组件分类" class="category-tabs" />
      <GlassSearch v-model="query" :items="searchItems" label="按名称筛选组件" placeholder="按名称筛选"
        empty="没有找到匹配的组件" class="catalog-search" :on-action="item => $router.push('/components/' + item.value)" />
    </div>
    <div v-if="visible.length" class="showcase-grid">
      <ShowcaseCard v-for="entry in visible" :key="entry.slug" :entry="entry" />
    </div>
    <div v-else class="catalog-empty" role="status">
      <p>没有找到匹配的组件。</p>
      <button type="button" class="text-link" @click="category = '全部'; query = ''">清除筛选</button>
    </div>
  </section>
</template>
