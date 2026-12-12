<template>
  <glass-surface :config="{ kind: 'slider', props: { ...props } }" @result="update" />
</template>

<script setup>
const props = defineProps({
  modelValue: { type: Number, required: true },
  label: { type: String, default: '' },
  disabled: Boolean,
  size: { type: String, default: 'md' },
  color: String,
  min: { type: Number, default: 0 },
  max: { type: Number, default: 100 },
  step: { type: Number, default: 1 },
  showValue: { type: Boolean, default: true },
})
const emit = defineEmits(['update:modelValue', 'change'])
function update(value) {
  emit('update:modelValue', value)
  emit('change', value)
}
</script>
