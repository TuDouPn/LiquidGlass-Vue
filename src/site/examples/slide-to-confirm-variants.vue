<script setup lang="ts">
import { GlassSlideToConfirm } from '../../components'

const send = () => new Promise<void>(resolve => setTimeout(resolve, 720))
</script>

<template>
  <div class="grid w-full max-w-xs gap-4">
    <GlassSlideToConfirm label="滑动发送" :on-confirm="send" pending-label="正在发送"
      success-label="已发送" :reset-after="1800" fill-class-name="bg-emerald-700 text-white" />
    <GlassSlideToConfirm label="滑动发送（空轨道）" :on-confirm="send" :fill="false"
      pending-label="正在发送" success-label="已发送" :reset-after="1800" />
  </div>
</template>
