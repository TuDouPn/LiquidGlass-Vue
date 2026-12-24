<script setup lang="ts">
import { t } from '../locale'
import { GlassCounter, GlassTabs, type GlassSurface } from '../../components'
import { computed, ref } from 'vue'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const ranges = [
  { value: 'day', label: t('日', 'Day'), distance: 7.4 },
  { value: 'week', label: t('周', 'Week'), distance: 52.1 },
  { value: 'month', label: t('月', 'Month'), distance: 218.3 },
  { value: 'year', label: t('年', 'Year'), distance: 1810 },
]
const view = ref<string | null>('week')
const distance = computed(() => ranges.find(item => item.value === view.value)?.distance)
const format = { useGrouping: false, maximumFractionDigits: 1 }
</script>

<template>
  <div class="grid justify-items-center gap-2">
    <strong class="text-2xl" aria-live="polite" aria-atomic="true">
      <template v-if="distance !== undefined"><GlassCounter :value="distance" :format="format" follow /> km</template>
    </strong>
    <p>{{ t('距离统计', 'Distance') }}</p>
    <GlassTabs :surface="surface" v-model="view" :options="ranges" :label="t('距离统计周期', 'Distance period')" />
  </div>
</template>
