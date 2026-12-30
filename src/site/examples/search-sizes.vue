<script setup lang="ts">
import { t } from '../locale'
import { GlassSearch, type GlassSearchSize } from '../../components'

const sizes: GlassSearchSize[] = ['sm', 'md', 'lg']
const items = [
  { value: 'calendar', label: t('日历', 'Calendar') },
  { value: 'camera', label: t('相机', 'Camera') },
  { value: 'calculator', label: t('计算器', 'Calculator') },
]
</script>

<template>
  <div class="grid w-full max-w-xs gap-4">
    <GlassSearch v-for="size in sizes" :key="size" :size="size" :items="items"
      :label="t('搜索应用', 'Search apps') + ' ' + size"
      :placeholder="t('搜索应用', 'Search apps') + ' · ' + size"
      :empty="t('没有找到匹配项', 'No matches found')" />
  </div>
</template>
