<script setup lang="ts">
import { GlassButton, GlassDateReel } from '../../components'
import { ref } from 'vue'

const date = ref<string | null>(null)
function nextHour() {
  const next = new Date(Date.now() + 60 * 60 * 1000)
  next.setMinutes(Math.ceil(next.getMinutes() / 5) * 5, 0, 0)
  const parts = [next.getFullYear(), next.getMonth() + 1, next.getDate(), next.getHours(), next.getMinutes()]
    .map(part => String(part).padStart(2, '0'))
  date.value = parts.slice(0, 3).join('-') + 'T' + parts.slice(3).join(':')
}
</script>

<template>
  <div class="grid w-full max-w-md gap-3">
    <GlassDateReel v-model="date" label="定时发送" mode="datetime"
      locale="zh-CN" :hour-cycle="24" :minute-step="5" />
    <GlassButton size="sm" @click="nextHour">一小时后</GlassButton>
  </div>
</template>
