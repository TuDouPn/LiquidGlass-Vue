<script setup lang="ts">
import { useGlassSurface, type GlassSurface } from './upstream/glass-surface'
// Liquid Glass UI, MIT. Based on upstream glass-card.tsx, 38ed8b9.
import { computed, useAttrs, type CSSProperties } from 'vue'
import GlassLayer from './upstream/GlassLayer.vue'
import type { GlassMaterial, GlassOptics } from './upstream/layer'

const CARD_OPTICS: GlassOptics = {
  bendMode: 'radial',
  // Light glass has neither line: their colours and widths stay, so a `borderAlpha` or an
  // `outlineAlpha` of yours is all it takes to draw one.
  borderColor: '#000000',
  borderAlpha: 0,
  borderWidth: 0.95,
  outlineColor: '#000000',
  outlineAlpha: 0,
  outlineWidth: 0.1,
  frostMix: 1,
  frostEdge: 1,
  saturation: 1.5,
  refraction: 1,
  bendDepth: 0.7,
  bendCurve: 12,
  dispersion: 0,
  magnify: 0,
  light: 0,
  cursorLight: false,
  shadow: 0,
}
const SHADOW = '0 16.5px 36px rgba(0, 0, 0, 0.08), 0 26.4px 55.9px rgba(0, 0, 0, 0.08)'
const TINT = 0.85
/** Dark glass: its own tint colour and cover, a white line just inside the rim and a faint black outline on the very edge. */
const DARK = { tintColor: '#282828', tint: 0.62, borderColor: '#ffffff', borderAlpha: 0.45, outlineColor: '#000000', outlineAlpha: 0.17 }
const BLUR = 3

// The look before the glass draws (first paint, and the permanent look without WebGL2):
// the same tint, frost and line in CSS, through --glass-card-tint (-dark) and --glass-card-blur.
const fallback: Record<GlassMaterial, string> = {
  // Text follows the glass's own tone once it draws, so it reads on any backdrop.
  clear:
    'border border-transparent bg-white/(--glass-card-tint) text-neutral-900 backdrop-blur-(--glass-card-blur) backdrop-saturate-150 dark:border-white/45 dark:bg-[#282828]/(--glass-card-tint-dark) dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
  tinted: '',
}

const AMOUNT = { clear: 0, default: 0.5, tinted: 1 }

const props = withDefaults(defineProps<{
  surface?: GlassSurface | 'clear'; tintAmount?: number | 'clear' | 'default' | 'tinted'; tintColor?: string; adaptive?: boolean
  material?: GlassMaterial; tint?: number; blur?: number; live?: boolean; swell?: boolean; optics?: GlassOptics; except?: string;
}>(), { material: 'clear', adaptive: true, live: false, swell: false })
const inherited = useGlassSurface()
const kind = computed(() => props.surface ?? inherited.value)
const faceLook = computed(() => ({ amount: typeof props.tintAmount === 'number' ? props.tintAmount : AMOUNT[props.tintAmount ?? 'default'], color: props.tintColor, adaptive: props.adaptive }))
const attrs = useAttrs()
const corners = () => /(^|\s)!?rounded-/.test(String(attrs.class ?? '')) ? '' : 'rounded-[28px]'
const look = computed(() => ({
  '--glass-card-tint': `${Math.min(1, Math.max(0, props.tint ?? TINT)) * 100}%`,
  '--glass-card-tint-dark': `${Math.min(1, Math.max(0, props.tint ?? DARK.tint)) * 100}%`,
  '--glass-card-blur': `${Math.max(0, props.blur ?? BLUR)}px`,
}) as CSSProperties)
const glass = computed<GlassOptics>(() => ({
  ...CARD_OPTICS,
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
  <div data-glass-host="" :data-glass-static-card="!live && !swell ? '' : undefined" :class="[corners(), fallback[material]]" :style="look">
    <GlassLayer :surface="kind" :dark-surface="kind === 'hybrid' && material === 'clear' ? 'liquid' : undefined" :look="faceLook" :material="material" :tint="tint ?? TINT" :blur="blur ?? BLUR" :live="live" :swell="swell" :pull="false" :optics="glass" :except="except" />
    <span v-if="kind === 'liquid' || kind === 'hybrid' || material !== 'clear'" aria-hidden="true"
      class="pointer-events-none absolute inset-0 rounded-[inherit]"
      :class="kind === 'hybrid' && material === 'clear' && 'hidden dark:block [[data-glass-tone=dark]>&]:block [[data-glass-tone=light]>&]:hidden'"
      :style="{ zIndex: -2, boxShadow: `var(--glass-card-shadow, ${SHADOW})` }" />
    <slot />
  </div>
</template>
