<script setup lang="ts">
import type { GlassSurface } from './upstream/glass-surface'
// Liquid Glass UI, MIT. Original shared glass, geometry and reveal from glass-button-group.tsx.
import { Toolbar, ToolbarButton, ToolbarSeparator } from '@ui-sdk/vue/toolbar'
import { computed, onUnmounted, provide, ref, shallowRef, useAttrs, type CSSProperties } from 'vue'
import GlassLayer from './upstream/GlassLayer.vue'
import GlassPopupAnchor from './upstream/GlassPopupAnchor.vue'
import type { GlassPopup } from './upstream/popup'
import GlassReveal from './upstream/GlassReveal.vue'
import GlassSwap from './upstream/GlassSwap'
import { followGlass, type GlassMaterial } from './upstream/layer'
import type { GlassTempo } from './upstream/engine'
import { groupPopupKey } from './upstream/menu-context'

export type GlassButtonGroupSize = 'sm' | 'md' | 'lg'
// The body: its padding, and its corners when stacked (an item's half height plus the padding,
// so the items sit concentric in the corners). Side by side it is a pill.
const bodies: Record<GlassButtonGroupSize, { pad: string; stacked: string }> = {
  sm: { pad: 'p-0.5', stacked: 'rounded-[16px]' },
  md: { pad: 'p-1', stacked: 'rounded-[20px]' },
  lg: { pad: 'p-1', stacked: 'rounded-[24px]' },
}

// A separator in a row is half an item tall. (A share of the row's height would be none at all:
// the row has no height of its own to take a share of.)
const rules: Record<GlassButtonGroupSize, string> = { sm: 'h-3.5', md: 'h-4', lg: 'h-5' }

const items: Record<GlassButtonGroupSize, string> = {
  sm: 'h-7 min-w-7 gap-1.5 px-3 text-[13px] [&_svg]:size-3.5',
  md: 'h-8 min-w-8 gap-2 px-3.5 text-sm [&_svg]:size-4',
  lg: 'h-10 min-w-10 gap-2 px-4.5 text-[15px] [&_svg]:size-[18px]',
}

// An item's padding at each end (px), as `items` has it: an item with `reveal` goes between none and this.
const pads: Record<GlassButtonGroupSize, number> = { sm: 12, md: 14, lg: 18 }
/** The space between an item's icon and its word (px), as `items` has it. */
const gaps: Record<GlassButtonGroupSize, number> = { sm: 6, md: 8, lg: 8 }
/** How long a word a finger brought stays after the finger has lifted (ms). */
const TOUCH_HOLD = 1200

// The glass sizes its shadow by its height. A stack is several items tall: bring the shadow
// back to about one item's.
const STACKED = { shadowOffset: 0.35, shadowSoftness: 0.35 }

// Tinted glass with no `bg-*` class of your own is white, in light and dark.
const WHITE = 'bg-white text-neutral-900'

// The look before the glass draws (first paint, and the permanent look without WebGL2).
const fallback: Record<GlassMaterial, string> = {
  // Text follows the glass's own tone once it draws, so it reads on any backdrop.
  clear:
    'border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
  tinted: '',
}


const props = withDefaults(defineProps<{
  surface?: GlassSurface
  options?: { value: string; label: string; reveal?: string; disabled?: boolean; separator?: boolean }[];
  label: string; orientation?: 'horizontal' | 'vertical'; disabled?: boolean; loop?: boolean;
  size?: GlassButtonGroupSize; material?: GlassMaterial; tint?: number; tempo?: GlassTempo; popup?: GlassPopup;
}>(), { orientation: 'horizontal', size: 'md' })
const emit = defineEmits<{ select: [value: string] }>()
const attrs = useAttrs()
const coloured = () => /(^|\s)!?bg-/.test(String(attrs.class ?? ''))
const fill = () => props.material ?? (coloured() ? 'tinted' : 'clear')
const vertical = computed(() => props.orientation === 'vertical')
const menuPopup = shallowRef<GlassPopup>()
const groupPopup = computed(() => props.popup ?? menuPopup.value)
const opened = ref('')
let closing: ReturnType<typeof setTimeout> | undefined
onUnmounted(() => clearTimeout(closing))

const containerClasses = () => {
  const own = String(attrs.class ?? '')
  const white = fill() === 'tinted' && !coloured() ? WHITE : ''
  const corners = /(^|\s)!?rounded-/.test(own) ? '' : vertical.value ? bodies[props.size].stacked : 'rounded-full'
  return `inline-flex shrink-0 ${vertical.value ? 'flex-col items-stretch' : 'items-center'} ${corners} ${bodies[props.size].pad} font-semibold whitespace-nowrap select-none ${fallback[fill()]} ${white}`
}
const reveal = 'duration-[320ms] ease-[cubic-bezier(0.4,0,0.6,1)] motion-reduce:transition-none'
const itemLook = computed(() => `inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full ${items[props.size]} outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 [&_svg]:shrink-0`)
provide(groupPopupKey, {
  itemClass: itemLook,
  register(popup) {
    menuPopup.value = popup
    return () => { if (menuPopup.value === popup) menuPopup.value = undefined }
  },
})

function turn(event: Event, value: string, next: boolean, after = 0) {
  const element = event.currentTarget as Element
  clearTimeout(closing)
  const go = () => {
    if (next || opened.value === value) opened.value = next ? value : ''
    followGlass(element.closest('[role="toolbar"]') ?? element.closest('[data-glass-host]') ?? element)
  }
  if (after) closing = setTimeout(go, after)
  else go()
}
function itemStyle(value: string): CSSProperties {
  return { '--glass-gap': gaps[props.size] + 'px', paddingInline: `calc(${pads[props.size]}px * max(var(--glass-open, 0), ${Number(opened.value === value)}))` }
}
</script>

<template>
  <Toolbar :orientation="orientation" :disabled="disabled" :loop="loop" data-glass-host="" :data-glass-tempo="tempo"
    :aria-label="label" :class="containerClasses()" :data-glass-fill="groupPopup && fill() === 'tinted' ? '' : undefined">
    <GlassPopupAnchor v-if="groupPopup" :popup="groupPopup" />
    <GlassLayer v-else :surface="surface" :material="fill()" :tint="tint" :optics="vertical ? STACKED : undefined" />
    <slot>
      <template v-for="option in options" :key="option.value">
        <ToolbarSeparator v-if="option.separator" class="shrink-0 bg-current opacity-20"
          :class="vertical ? 'mx-2.5 my-0.5 h-px' : ['mx-0.5 w-px', rules[size]]" />
        <ToolbarButton type="button" :disabled="option.disabled" :aria-label="option.reveal"
          class="glass-native" :class="[itemLook, option.reveal ? 'transition-[padding] ' + reveal : '']"
          :style="option.reveal ? itemStyle(option.value) : undefined"
          @click="emit('select', option.value)" @pointerenter="option.reveal && turn($event, option.value, true)"
          @pointerleave="option.reveal && turn($event, option.value, false, $event.pointerType === 'touch' ? TOUCH_HOLD : 0)"
          @focus="option.reveal && ($event.currentTarget as Element).matches(':focus-visible') && turn($event, option.value, true)"
          @blur="option.reveal && turn($event, option.value, false)">
          <GlassReveal v-if="option.reveal" :word="option.reveal" :shown="opened === option.value" keep>
            <slot name="icon" :option="option">{{ option.label }}</slot>
          </GlassReveal>
          <GlassSwap v-else>{{ option.label }}</GlassSwap>
        </ToolbarButton>
      </template>
    </slot>
  </Toolbar>
</template>
