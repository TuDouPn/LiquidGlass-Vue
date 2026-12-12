<script setup lang="ts">
import { t } from '../locale'
import { GlassSelect } from '../../components'
import { ref } from 'vue'
defineProps<{ quick?: boolean }>()
const delivery = ref<string | null>(null)
const options = [
  { value: 'standard', label: t('标准配送', 'Standard delivery') },
  { value: 'express', label: t('次日达', 'Next-day delivery') },
  { value: 'pickup', label: t('门店自取', 'Store pickup') },
]
</script>

<template>
  <div class="w-full max-w-xs">
    <GlassSelect v-model="delivery" :label="t('配送方式', 'Delivery method')" :placeholder="t('选择配送速度', 'Choose delivery speed')"
      name="delivery" :options="options" :tempo="quick ? 'quick' : 'default'" />
  </div>
</template>
