<script setup lang="ts">
import { useGlassSurface, type GlassSurface } from './upstream/glass-surface'
// Liquid Glass UI, MIT. Based on upstream glass-tabs.tsx, 38ed8b9.
import { useAttrs } from 'vue'
import GlassLayer from './upstream/GlassLayer.vue'
import GlassTravelLens from './upstream/GlassTravelLens.vue'
import { SegmentedControl, SegmentedControlItem } from '@ui-sdk/vue/segmented-control'

const props = withDefaults(defineProps<{
  surface?: GlassSurface
  live?: boolean
  options: readonly { value: string; label: string; 'aria-label'?: string }[];
  label?: string; orientation?: 'horizontal' | 'vertical'; name?: string;
  size?: 'sm' | 'md' | 'lg'; highlightClassName?: string;
}>(), {
  label: '切换选项', orientation: 'horizontal', size: 'md',
})
const value = defineModel<string | null>({ required: true })
const attrs = useAttrs()
const customTrack = () => /(^|\s)!?bg-/.test(String(attrs.class ?? ''))
const trackSurface = useGlassSurface(() => props.surface)
const overGlass = () => trackSurface.value !== 'liquid'
const highlight = () => props.highlightClassName ?? (overGlass() ? 'bg-black/[0.075] dark:bg-black/[0.34]' : 'bg-white dark:bg-neutral-700')
/** The lens takes the light of a press, not the track under it. */
const TRACK = { pointerLight: false }

/** Over text the track covers what is behind it as GlassCard does, and the labels are a shade stronger. (Not a track in a colour of yours.) */
const COVERED = '[[data-glass-over-text]&]:bg-neutral-100/90 [[data-glass-over-text]&]:backdrop-blur-[3px] dark:[[data-glass-over-text]&]:bg-neutral-900/90'
const LABEL_OVER_TEXT = '[[data-glass-over-text]_&]:not-hover:text-neutral-600 dark:[[data-glass-over-text]_&]:not-hover:text-neutral-300'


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
  const background = overGlass() ? 'bg-white/70 backdrop-blur-md dark:bg-neutral-800/70'
    : customTrack() ? '' : 'bg-black/[0.05] dark:bg-white/[0.08] ' + COVERED
  return `relative isolate inline-flex ${vertical ? 'flex-col items-stretch' : 'items-center'} gap-1 ${corners} ${background} p-1`
}
const itemClass = (selected: boolean) => `relative inline-flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-200 outline-none [[data-glass-moving]_&]:transition-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] [&_svg]:shrink-0 ${sizes[props.size]} ${overGlass() ? 'text-neutral-900 dark:text-white' : selected
  ? 'text-neutral-900 dark:text-white [[data-glass-traveling]_&]:text-neutral-500 dark:[[data-glass-traveling]_&]:text-neutral-400'
  : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white ' + LABEL_OVER_TEXT}`
</script>

<template>
  <SegmentedControl v-model="value" :aria-label="label" :orientation="orientation" :name="name"
    data-glass-host="" data-glass-track="" :class="rootClass()">
    <GlassLayer v-if="overGlass()" :surface="trackSurface" :live="live" :optics="TRACK" :swell="false" />
    <GlassTravelLens :surface="trackSurface" :value="value" :orientation="orientation" />
    <SegmentedControlItem v-for="option in options" :key="option.value" class="glass-native"
      :value="option.value" :aria-label="option['aria-label']" :class="itemClass(option.value === value)">
      <span v-if="option.value === value" aria-hidden="true" data-glass-highlight=""
        class="absolute inset-0 rounded-full [[data-glass-moving]_&]:opacity-0" :class="highlight()" />
      <span v-if="$slots.icon" class="relative z-20 flex"><slot name="icon" :option="option" /></span>
      <span v-if="option.label" class="relative z-20">{{ option.label }}</span>
    </SegmentedControlItem>
  </SegmentedControl>
</template>
