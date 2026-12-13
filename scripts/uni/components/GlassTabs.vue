<script setup lang="ts">
// Liquid Glass UI, MIT. Based on upstream glass-tabs.tsx, 476bd84.
import { useAttrs } from 'vue'
import GlassTravelLens from './upstream/GlassTravelLens.vue'
import { SegmentedControl, SegmentedControlItem } from '@ui-sdk/vue/segmented-control'

const props = withDefaults(defineProps<{
  options: readonly { value: string; label: string; 'aria-label'?: string }[];
  label?: string; orientation?: 'horizontal' | 'vertical'; name?: string;
  size?: 'sm' | 'md' | 'lg'; highlightClassName?: string;
}>(), {
  label: '切换选项', orientation: 'horizontal', size: 'md', highlightClassName: 'bg-white dark:bg-neutral-700',
})
const value = defineModel<string | null>({ required: true })
const attrs = useAttrs()
const sizes = {
  sm: 'h-7 px-3 text-xs gap-1.5 [&_svg]:size-3.5',
  md: 'h-8 px-3.5 text-[13px] gap-1.5 [&_svg]:size-4',
  lg: 'h-10 px-4 text-sm gap-2 [&_svg]:size-4',
}

// Outer corners concentric with the pill items (`item half-height + p-1`).
const stacked = {
  sm: 'rounded-[18px]',
  md: 'rounded-[20px]',
  lg: 'rounded-[24px]',
}


const rootClass = () => {
  const vertical = props.orientation === 'vertical'
  const corners = /(^|\s)!?rounded-/.test(String(attrs.class ?? '')) ? '' : vertical ? stacked[props.size] : 'rounded-full'
  return `relative isolate inline-flex ${vertical ? 'flex-col items-stretch' : 'items-center'} gap-1 ${corners} bg-black/[0.05] p-1 dark:bg-white/[0.08]`
}
const itemClass = (selected: boolean) => `relative inline-flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-200 outline-none [[data-glass-moving]_&]:transition-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] [&_svg]:shrink-0 ${sizes[props.size]} ${selected
  ? 'text-neutral-900 dark:text-white [[data-glass-traveling]_&]:text-neutral-500 dark:[[data-glass-traveling]_&]:text-neutral-400'
  : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'}`
</script>

<template>
  <SegmentedControl v-model="value" :aria-label="label" :orientation="orientation" :name="name"
    data-glass-host="" :class="rootClass()">
    <GlassTravelLens :value="value" :orientation="orientation" />
    <SegmentedControlItem v-for="option in options" :key="option.value" class="glass-native"
      :value="option.value" :aria-label="option['aria-label']" :class="itemClass(option.value === value)">
      <span v-if="option.value === value" aria-hidden="true" data-glass-highlight=""
        class="absolute inset-0 rounded-full [[data-glass-moving]_&]:opacity-0" :class="highlightClassName" />
      <span v-if="$slots.icon" class="relative z-20 flex"><slot name="icon" :option="option" /></span>
      <span v-if="option.label" class="relative z-20">{{ option.label }}</span>
    </SegmentedControlItem>
  </SegmentedControl>
</template>
