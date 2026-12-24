<script setup lang="ts">
import { t } from '../locale'
import { GlassButton, GlassSlideToConfirm, type GlassSurface } from '../../components'
import { ref } from 'vue'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const status = ref(t('起床时间到了', 'Time to wake up'))
</script>

<template>
  <div class="grid w-full max-w-xs justify-items-center gap-3">
    <p aria-live="polite">{{ status }}</p>
    <strong class="text-2xl">07:00</strong>
    <GlassButton material="tinted" class="bg-orange-600 text-white" @click="status = t('闹钟已延后', 'Alarm snoozed')">{{ t('稍后提醒', 'Remind me later') }}</GlassButton>
    <GlassSlideToConfirm :surface="surface" :label="t('滑动停止闹钟', 'Slide to stop the alarm')" :fill="false" mirror
      :on-confirm="() => { status = t('闹钟已停止', 'Alarm stopped') }" :success-label="t('已停止', 'Stopped')" :reset-after="1800">
      <template #icon>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <rect width="16" height="16" rx="3.5" />
        </svg>
      </template>
    </GlassSlideToConfirm>
  </div>
</template>
