<script setup lang="ts">
import type { GlassSurface } from './upstream/glass-surface'
// Liquid Glass UI, MIT. Based on upstream glass-popover.tsx at 476bd84.
import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/vue/popover'
import GlassPopupAnchor from './upstream/GlassPopupAnchor.vue'
import GlassPopupSurface from './upstream/GlassPopupSurface.vue'
import GlassPopupText from './upstream/GlassPopupText.vue'
import type { GlassTempo } from './upstream/engine'
import { OVER_CENTER, OVER_EDGE, useGlassPopup } from './upstream/popup'

const props = withDefaults(defineProps<{
  surface?: GlassSurface
  label?: string; trigger?: string; from?: 'top' | 'bottom'; over?: 'center' | 'edge'; tempo?: GlassTempo;
  side?: 'top' | 'right' | 'bottom' | 'left'; align?: 'start' | 'center' | 'end'; sideOffset?: number;
}>(), { label: '浮层', from: 'bottom', over: 'center', side: 'bottom', align: 'center' })
const opened = defineModel<boolean>({ default: false })
const popup = useGlassPopup(() => ({ surface: props.surface, opening: 'morph', from: props.from, tempo: props.tempo }))
</script>

<template>
  <Popover v-model="opened">
    <PopoverTrigger data-glass-host=""
      class="glass-native inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white/60 px-5 text-[15px] font-medium whitespace-nowrap text-neutral-900 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 [&_svg]:size-4 [&_svg]:shrink-0">
      <GlassPopupAnchor :popup="popup" />
      <span class="inline-flex items-center gap-[inherit]"><slot name="trigger"><GlassPopupText :text="trigger ?? label" /></slot></span>
    </PopoverTrigger>
    <PopoverContent data-glass-popup="" data-glass-skip="" :aria-label="label" :side="over === 'center' ? 'bottom' : side"
      :align="align" :side-offset="sideOffset ?? 0"
      class="group/glass w-72 max-w-[calc(100vw-1rem)] rounded-[26px] p-4 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
      :class="sideOffset === undefined ? (over === 'center' ? OVER_CENTER : OVER_EDGE) : ''">
      <GlassPopupSurface :popup="popup" />
      <div data-glass-list="" class="flex flex-col gap-3"><slot /></div>
    </PopoverContent>
  </Popover>
</template>
