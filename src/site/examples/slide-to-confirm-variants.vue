<script setup lang="ts">
import { t } from '../locale'
import { GlassSlideToConfirm } from '../../components'

const send = () => new Promise<void>(resolve => setTimeout(resolve, 720))
</script>

<template>
  <div class="grid w-full max-w-xs gap-4">
    <GlassSlideToConfirm surface="hybrid" :label="t('滑动发送', 'Slide to send')" :on-confirm="send" :pending-label="t('正在发送', 'Sending')"
      :success-label="t('已发送', 'Sent')" :reset-after="1800" fill-class-name="bg-emerald-700 text-white" />
    <GlassSlideToConfirm surface="hybrid" :label="t('滑动发送（空轨道）', 'Slide to send (empty track)')" :on-confirm="send" :fill="false"
      :pending-label="t('正在发送', 'Sending')" :success-label="t('已发送', 'Sent')" :reset-after="1800" />
  </div>
</template>
