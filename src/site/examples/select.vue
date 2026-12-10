<script setup lang="ts">
import { GlassSelect } from '../../components'
import { ref } from 'vue'
const delivery = ref<string | null>(null)
const options = [
  { value: 'standard', label: '标准配送' },
  { value: 'express', label: '次日达' },
  { value: 'pickup', label: '门店自取' },
]
</script>

<template>
  <div class="w-full max-w-xs">
    <GlassSelect v-model="delivery" label="配送方式" placeholder="选择配送速度" name="delivery" :options="options" />
  </div>
</template>
