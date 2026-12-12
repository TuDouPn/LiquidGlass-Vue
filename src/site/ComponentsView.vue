<script setup lang="ts">
import { locale, t } from './locale'
import { computed, ref } from 'vue'
import { Box } from 'lucide-vue-next'
import { GlassSearch, GlassTabs } from '../components'
import { catalog, categories, categoryLabel } from './catalog'
import ShowcaseCard from './ShowcaseCard.vue'

// The first row is part of the incoming page picture. Mount the demos below it on approach.
const enteringWithSweep = document.documentElement.hasAttribute('data-sweep')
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
</script>

<template>
  <section class="listing component-catalog" aria-labelledby="catalog-title">
    <div class="page-wrap">
      <header class="page-head catalog-head">
        <h1 id="catalog-title">{{ t('组件', 'Components') }}</h1>
        <p>{{ t('在这里体验液态玻璃组件，打开组件文档查看 Vue 用法。', 'Try the liquid glass components here, then open their docs for Vue examples.') }}</p>
      </header>
      <div class="catalog-tools">
        <GlassTabs v-model="category" :options="categoryOptions" :label="t('组件分类', 'Component categories')" class="category-tabs" />
        <GlassSearch v-model="query" :layers="searchLayers" :label="t('按名称筛选组件', 'Filter components by name')" :placeholder="t('按名称筛选', 'Filter by name')"
          :empty="t('没有找到匹配的组件', 'No matching components')" class="catalog-search" :on-action="item => $router.push('/components/' + item.value)" />
      </div>
      <ShowcaseCard v-if="featured" :entry="featured" featured />
      <div v-if="tiles.length" class="showcase-grid">
        <ShowcaseCard v-for="(entry, index) in tiles" :key="entry.slug" :entry="entry"
          :defer-demo="enteringWithSweep && index >= 3" />
      </div>
      <div v-if="!visible.length" class="catalog-empty" role="status">
        <p>{{ t('没有找到匹配的组件。', 'No matching components.') }}</p>
        <button type="button" class="text-link" @click="category = '全部'; query = ''">{{ t('清除筛选', 'Clear filters') }}</button>
      </div>
    </div>
  </section>
</template>
