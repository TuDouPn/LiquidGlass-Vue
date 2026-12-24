<script setup lang="ts">
import { t } from '../locale'
import { GlassSelect, type GlassSurface } from '../../components'
import { ref } from 'vue'

withDefaults(defineProps<{ quick?: boolean; surface?: GlassSurface }>(), { surface: 'hybrid', quick: false })

const delivery = ref<string | null>(null)
const options = [
  { value: 'standard', group: t('送货上门', 'Delivery'), label: t('标准配送', 'Standard delivery') },
  { value: 'express', group: t('送货上门', 'Delivery'), label: t('次日达', 'Next-day delivery') },
  { value: 'pickup', group: t('自取', 'Collection'), label: t('门店自取', 'Store pickup') },
]
</script>

<template>
  <div class="w-full max-w-64">
    <GlassSelect :surface="surface" v-model="delivery" :label="t('配送方式', 'Delivery method')" :placeholder="t('选择配送速度', 'Choose delivery speed')"
      :search="t('搜索方式或分组', 'Search methods or groups')" :empty="t('没有匹配的配送方式', 'No matching methods')"
      name="delivery" :options="options" :tempo="quick ? 'quick' : 'default'" />
  </div>
</template>
