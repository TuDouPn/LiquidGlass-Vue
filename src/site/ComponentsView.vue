<script setup lang="ts">
import { locale, t } from './locale'
import { computed, ref } from 'vue'
import { Box } from 'lucide-vue-next'
import { GlassSearch, GlassTabs } from '../components'
import { catalog, categories, categoryLabel } from './catalog'
import ShowcaseCard from './ShowcaseCard.vue'

const categoryOptions = computed(() => categories.map(item => ({ value: item, label: categoryLabel(item, locale.value === 'en') })))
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
  label: t(entry.name, entry.englishName),
  description: entry.component,
  keywords: [entry.name, entry.englishName, entry.component, entry.slug],
  icon: Box,
})))
const searchLayers = computed(() => [{ value: 'components', label: t('组件', 'Components'), items: searchItems.value }])
</script>

<template>
  <section class="page-wrap listing">
    <header class="page-head"><h1>{{ t('组件', 'Components') }}</h1><p>{{ t('浏览玻璃组件与页面过渡，打开任意条目查看 Vue 用法。', 'Browse glass components and page transitions. Open any entry to see how to use it in Vue.') }}</p></header>
    <div class="catalog-tools">
      <GlassTabs v-model="category" :options="categoryOptions" :label="t('组件分类', 'Component categories')" class="category-tabs" />
      <GlassSearch v-model="query" :layers="searchLayers" :label="t('按名称筛选组件', 'Filter components by name')" :placeholder="t('按名称筛选', 'Filter by name')"
        :empty="t('没有找到匹配的组件', 'No matching components')" class="catalog-search" :on-action="item => $router.push('/components/' + item.value)" />
    </div>
    <div v-if="visible.length" class="showcase-grid">
      <ShowcaseCard v-for="entry in visible" :key="entry.slug" :entry="entry" />
    </div>
    <div v-else class="catalog-empty" role="status">
      <p>{{ t('没有找到匹配的组件。', 'No matching components.') }}</p>
      <button type="button" class="text-link" @click="category = '全部'; query = ''">{{ t('清除筛选', 'Clear filters') }}</button>
    </div>
  </section>
</template>
