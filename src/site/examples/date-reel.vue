<script setup lang="ts">
import { t } from '../locale'
import { GlassDateReel } from '../../components'
import { ref } from 'vue'
const date = ref<string | null>()
</script>

<template>
  <div class="flex w-full max-w-sm justify-center">
    <GlassDateReel v-model="date" :label="t('定时发送', 'Schedule send')" mode="datetime" :locale="t('zh-CN', 'en-US')" :hour-cycle="24" :minute-step="5" />
  </div>
</template>
