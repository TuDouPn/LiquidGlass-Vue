<script setup lang="ts">
// Liquid Glass UI, MIT. Based on upstream glass-card.tsx, 476bd84.
import { computed, useAttrs, type CSSProperties } from 'vue'
import GlassLayer from './upstream/GlassLayer.vue'
import type { GlassMaterial, GlassOptics } from './upstream/layer'

// A shallow bevel bends and separates the backdrop colours at the rim while the face stays frosted.
// The two soft CSS shadows are the same at every card size.
const CARD_OPTICS: GlassOptics = {
  bendMode: 'bezel',
  borderColor: '#ffffff',
  borderAlpha: 0.32,
  borderWidth: 0.95,
  outlineColor: '#000000',
  outlineAlpha: 0,
  outlineWidth: 0.1,
  frostMix: 1,
  frostEdge: 1,
  saturation: 1.5,
  refraction: 2.15,
  bendDepth: 0.34,
  bendCurve: 12,
  dispersion: 0.32,
  magnify: 0,
  rimShine: 0.74,
  rim: 0.85,
  inner: 0.55,
  mirror: 1.15,
  cursorLight: false,
  shadow: 0,
}
const SHADOW = '0 16.5px 36px rgba(0, 0, 0, 0.08), 0 26.4px 55.9px rgba(0, 0, 0, 0.08)'
const TINT = 0.62
/** Dark glass: its own tint colour and cover, a white line just inside the rim and a faint black outline on the very edge. */
const DARK = { tintColor: '#20232b', tint: 0.64, borderColor: '#ffffff', borderAlpha: 0.45, outlineColor: '#000000', outlineAlpha: 0.17 }
const BLUR = 3

// The look before the glass draws (first paint, and the permanent look without WebGL2):
// the same tint, frost and line in CSS, through --glass-card-tint (-dark) and --glass-card-blur.
const fallback: Record<GlassMaterial, string> = {
  // Text follows the glass's own tone once it draws, so it reads on any backdrop.
  clear:
    'border border-white/32 bg-white/(--glass-card-tint) text-neutral-900 backdrop-blur-(--glass-card-blur) backdrop-saturate-150 dark:border-white/45 dark:bg-[#20232b]/(--glass-card-tint-dark) dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
  tinted: '',
}

const props = withDefaults(defineProps<{
  material?: GlassMaterial; tint?: number; blur?: number; live?: boolean; swell?: boolean; optics?: GlassOptics; except?: string;
}>(), { material: 'clear', blur: BLUR, live: false, swell: false })
const attrs = useAttrs()
const corners = () => /(^|\s)!?rounded-/.test(String(attrs.class ?? '')) ? '' : 'rounded-[28px]'
const look = computed(() => ({
  '--glass-card-tint': `${Math.min(1, Math.max(0, props.tint ?? TINT)) * 100}%`,
  '--glass-card-tint-dark': `${Math.min(1, Math.max(0, props.tint ?? DARK.tint)) * 100}%`,
  '--glass-card-blur': `${Math.max(0, props.blur)}px`,
}) as CSSProperties)
const glass = computed<GlassOptics>(() => ({
  ...CARD_OPTICS,
  light: props.material === 'clear' ? 0.55 : 0,
  ...props.optics,
  dark: {
    tintColor: DARK.tintColor,
    tint: props.tint ?? DARK.tint,
    borderColor: props.optics?.borderColor ?? DARK.borderColor,
    borderAlpha: props.optics?.borderAlpha ?? DARK.borderAlpha,
    outlineColor: props.optics?.outlineColor ?? DARK.outlineColor,
    outlineAlpha: props.optics?.outlineAlpha ?? DARK.outlineAlpha,
    ...props.optics?.dark,
  },
}))
</script>

<template>
  <div data-glass-host="" :class="[corners(), fallback[material]]" :style="[look, attrs.onClick ? { touchAction: 'manipulation' } : undefined]">
    <GlassLayer :material="material" :tint="tint ?? TINT" :blur="blur" :live="live" :swell="swell" :pull="false" :optics="glass" :except="except" />
    <span aria-hidden="true" class="pointer-events-none absolute inset-0 rounded-[inherit]"
      :style="{ zIndex: -2, boxShadow: `var(--glass-card-shadow, ${SHADOW})` }" />
    <slot />
  </div>
</template>
