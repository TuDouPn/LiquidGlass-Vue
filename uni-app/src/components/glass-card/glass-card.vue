<template>
  <view class="lg-card">
    <view class="lg-overlay">
      <glass-surface :config="{ kind: 'card', props: { live, tint, blur } }" />
    </view>
    <view class="lg-card-content" data-glass-skip=""><slot /></view>
  </view>
</template>

<script setup>
defineProps({
  live: Boolean,
  tint: { type: Number, default: 0.62 },
  blur: { type: Number, default: 3 },
})
</script>

<style scoped>
.lg-card { position: relative; }
.lg-overlay { position: absolute; inset: 0; pointer-events: none; }
.lg-card-content { position: relative; padding: 24px; }
</style>
