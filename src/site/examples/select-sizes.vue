<script setup lang="ts">
import { t } from '../locale'
import { GlassSelect, type GlassSelectSize } from '../../components'

const sizes: GlassSelectSize[] = ['sm', 'md', 'lg']
const cities = [
  { value: 'sh', label: t('上海', 'Shanghai') },
  { value: 'bj', label: t('北京', 'Beijing') },
  { value: 'hz', label: t('杭州', 'Hangzhou') },
]
</script>

<template>
  <div class="grid gap-4">
    <GlassSelect v-for="size in sizes" :key="size" :size="size" :options="cities"
      :aria-label="t('目的地', 'Destination') + ' ' + size"
      :placeholder="t('选择城市', 'Choose city') + ' · ' + size" />
  </div>
</template>
