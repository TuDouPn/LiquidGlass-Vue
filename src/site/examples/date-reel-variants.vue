<script setup lang="ts">
import { t } from '../locale'
import { GlassButton, GlassDateReel } from '../../components'
import { ref } from 'vue'

const date = ref<string | null>()
function nextHour() {
  const next = new Date(Date.now() + 60 * 60 * 1000)
  next.setMinutes(Math.ceil(next.getMinutes() / 5) * 5, 0, 0)
  const parts = [next.getFullYear(), next.getMonth() + 1, next.getDate(), next.getHours(), next.getMinutes()]
    .map(part => String(part).padStart(2, '0'))
  date.value = parts.slice(0, 3).join('-') + 'T' + parts.slice(3).join(':')
}
</script>

<template>
  <div class="grid w-full max-w-md justify-items-center gap-3">
    <GlassDateReel v-model="date" :label="t('定时发送', 'Schedule send')" mode="datetime"
      :locale="t('zh-CN', 'en-US')" :hour-cycle="24" :minute-step="5" />
    <GlassButton surface="hybrid" size="sm" @click="nextHour">{{ t('一小时后', 'In one hour') }}</GlassButton>
  </div>
</template>
