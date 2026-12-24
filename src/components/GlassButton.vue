<script setup lang="ts">
import type { GlassSurface } from './upstream/glass-surface'
// Liquid Glass UI, MIT. Based on upstream glass-button.tsx, 476bd84.
import { Button } from '@ui-sdk/vue/button'
import { computed, useAttrs } from 'vue'
import type { GlassTempo } from './upstream/engine'
import GlassLayer from './upstream/GlassLayer.vue'
import GlassSwap from './upstream/GlassSwap'
import type { GlassMaterial } from './upstream/layer'

type GlassButtonSize = 'sm' | 'md' | 'lg' | 'xl'
const props = withDefaults(defineProps<{
  surface?: GlassSurface
  material?: GlassMaterial; variant?: GlassMaterial; size?: GlassButtonSize; iconPosition?: 'start' | 'end';
  tint?: number; pull?: boolean; swell?: boolean; live?: boolean; tempo?: GlassTempo; type?: 'button' | 'submit' | 'reset'; disabled?: boolean;
}>(), { size: 'md', iconPosition: 'end', pull: true, swell: true, type: 'button' })
const attrs = useAttrs()
const material = computed(() => props.material ?? props.variant ?? 'clear')

const sizes: Record<GlassButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-4 text-[13px] [&_svg]:size-3.5',
  md: 'h-10 gap-2 px-5 text-sm [&_svg]:size-4',
  lg: 'h-12 gap-2 px-6 text-[15px] [&_svg]:size-[18px]',
  xl: 'h-16 gap-2.5 px-8 text-lg [&_svg]:size-5',
}

// The look before the glass draws (first paint, and the permanent look without WebGL2).
const fallback: Record<GlassMaterial, string> = {
  // Text follows the glass's own tone once it draws, so it reads on any backdrop.
  clear:
    'border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
  tinted: '',
}

const classes = () => {
  const corners = /(^|\s)!?rounded-/.test(String(attrs.class ?? '')) ? '' : 'rounded-full'
  return `inline-flex shrink-0 cursor-pointer items-center justify-center ${corners} font-semibold whitespace-nowrap select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:opacity-40 [&_svg]:shrink-0 ${sizes[props.size]} ${fallback[material.value]}`
}
</script>

<template>
  <Button data-glass-host="" class="glass-native" :class="classes()" :data-glass-tempo="tempo" :type="type" :disabled="disabled">
    <template v-if="$slots.render" #render="scope"><slot name="render" v-bind="scope" /></template>
    <GlassLayer :surface="surface" :material="material" :tint="tint" :pull="pull" :swell="swell" :live="live" />
    <GlassSwap v-if="$slots.icon && iconPosition === 'start'"><slot name="icon" /></GlassSwap>
    <GlassSwap><slot /></GlassSwap>
    <GlassSwap v-if="$slots.icon && iconPosition === 'end'"><slot name="icon" /></GlassSwap>
  </Button>
</template>
