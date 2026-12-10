<script setup lang="ts">
import { GlassTabs } from '../../components'
import { computed, ref } from 'vue'

const ranges = [
  { value: 'day', label: '日', distance: '7.4' },
  { value: 'week', label: '周', distance: '52.1' },
  { value: 'month', label: '月', distance: '218.3' },
  { value: 'year', label: '年', distance: '1810' },
]
const view = ref<string | null>('week')
const range = computed(() => ranges.find(item => item.value === view.value))
</script>

<template>
  <div class="grid justify-items-center gap-2">
    <strong class="text-2xl" aria-live="polite">{{ range?.distance }} km</strong>
    <p>距离统计</p>
    <GlassTabs v-model="view" :options="ranges" label="距离统计周期" />
  </div>
</template>
