<template>
  <view class="lg-switch">
    <glass-surface :config="{ kind: 'switch', props: { ...props } }" @result="update" />
  </view>
</template>

<script setup>
const props = defineProps({
  modelValue: { type: Boolean, required: true },
  label: { type: String, default: '' },
  disabled: Boolean,
  size: { type: String, default: 'md' },
  color: String,
})
const emit = defineEmits(['update:modelValue', 'change'])
function update(value) {
  emit('update:modelValue', value)
  emit('change', value)
}
</script>

<style scoped>
.lg-switch { display: inline-flex; flex: none; }
</style>
