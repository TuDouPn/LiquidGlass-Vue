<script setup lang="ts">
import { GlassButton, GlassSlideToConfirm } from '../../components'
import { ref } from 'vue'

const status = ref('起床时间到了')
</script>

<template>
  <div class="grid w-full max-w-xs justify-items-center gap-3">
    <p aria-live="polite">{{ status }}</p>
    <strong class="text-2xl">07:00</strong>
    <GlassButton material="tinted" class="bg-orange-600 text-white" @click="status = '闹钟已延后'">稍后提醒</GlassButton>
    <GlassSlideToConfirm label="滑动停止闹钟" :fill="false" mirror
      :on-confirm="() => { status = '闹钟已停止' }" success-label="已停止" :reset-after="1800">
      <template #icon>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <rect width="16" height="16" rx="3.5" />
        </svg>
      </template>
    </GlassSlideToConfirm>
  </div>
</template>
