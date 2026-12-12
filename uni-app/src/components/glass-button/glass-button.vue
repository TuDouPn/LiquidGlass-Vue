<template>
  <view class="lg-button" :class="{ 'lg-disabled': disabled }">
    <view class="lg-overlay">
      <glass-surface :config="{ kind: 'button', props: { disabled, live, tint, 'aria-label': label } }"
        @result="activate" />
    </view>
    <view class="lg-button-text" data-glass-skip=""><slot>{{ label }}</slot></view>
  </view>
</template>

<script setup>
const props = defineProps({
  label: { type: String, default: '按钮' },
  disabled: Boolean,
  live: Boolean,
  tint: { type: Number, default: 0.6 },
})
const emit = defineEmits(['click'])
function activate() {
  if (!props.disabled) emit('click')
}
</script>

<style scoped>
.lg-button { position: relative; display: inline-flex; align-items: center; justify-content: center; min-height: 46px; }
.lg-disabled { opacity: .5; }
.lg-overlay { position: absolute; inset: 0; }
.lg-button-text { position: relative; pointer-events: none; padding: 0 24px; font-size: 15px; font-weight: 600; }
</style>
