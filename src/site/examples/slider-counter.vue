<script setup lang="ts">
import { ref } from 'vue'
import { GlassButton, GlassCounter } from '../../components'
import { t } from '../locale'

const distance = ref(52.1)
const format = { minimumFractionDigits: 1, maximumFractionDigits: 1 }
</script>

<template>
  <div class="grid justify-items-center gap-4">
    <strong class="text-3xl" aria-live="polite">
      <GlassCounter :value="distance" :format="format" follow /> km
    </strong>
    <div class="flex flex-wrap justify-center gap-2">
      <GlassButton surface="hybrid" @click="distance -= 0.1">{{ t('减少 0.1', 'Subtract 0.1') }}</GlassButton>
      <GlassButton surface="hybrid" @click="distance += 0.1">{{ t('增加 0.1', 'Add 0.1') }}</GlassButton>
      <GlassButton surface="hybrid" @click="distance = distance < 100 ? 2480 : 52.1">{{ t('切换距离', 'Switch distance') }}</GlassButton>
    </div>
  </div>
</template>
