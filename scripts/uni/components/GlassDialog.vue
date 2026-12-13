<script setup lang="ts">
// Liquid Glass UI, MIT. Original pane dimensions, frost and motion from glass-dialog.tsx.
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@ui-sdk/vue/dialog'
import { AlertDialog, AlertDialogBackdrop, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@ui-sdk/vue/alert-dialog'
import { computed } from 'vue'
import GlassCard from './GlassCard.vue'
import type { GlassOptics } from './upstream/layer'

const DIM = 0.3
/**
 * The pane's own glass, tuned over a page of text, and the glass of every surface that opens
 * over the page (GlassPopup's surfaces have the same values): Card's saturation with a 60% tint
 * (white, or black on a dark page), a 10.25 px frost that lets 11% of the sharp page through
 * and is a little heavier at the rim, a bend that stays close to the edge, and a 0.3 px line:
 * black at 8% on light glass, white at 79% on dark.
 */
const TINT = 0.6
const BLUR = 10.25
const PANE: GlassOptics = { borderColor: '#000000', borderAlpha: 0.08, borderWidth: 0.3, frostMix: 0.89, frostEdge: 1.15, bendDepth: 0.7, bendCurve: 12 }
const PANE_DARK = { tintColor: '#000000', borderColor: '#ffffff', borderAlpha: 0.79 }
/**
 * The pane's way in and out. It only fades and grows about its own middle, so the page the glass
 * pictured behind it is the page behind it at every size. In: up from 92% on a spring
 * (omega 16, zeta 0.6, sampled over 0.6 s), so it lands a little past its size and settles,
 * while it fades up. Out: it sinks to 97% and goes, in a quarter of the time.
 */
// (One literal: Tailwind reads class names from the source as they are written.)
const MOTION =
  '[transition:opacity_.2s_ease-out,scale_.6s_linear(0,0.094,0.303,0.54,0.752,0.914,1.02,1.076,1.094,1.089,1.07,1.048,1.027,1.011,1,0.993,0.991,0.991,0.993,0.995,1)] data-[starting-style]:scale-[0.92] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[ending-style]:[transition:opacity_.15s_cubic-bezier(0.23,1,0.32,1),scale_.15s_cubic-bezier(0.23,1,0.32,1)] motion-reduce:scale-100!'
/**
 * The pane's layout, measured on Apple's alert: the title and message 22 px in from the edge,
 * the buttons 14 px, 48 px tall capsules 10 px apart, and corners of 14 + 24 = 38 px. An alert
 * is narrower than a dialog (20rem, a phone's alert), a dialog leaves room for a form (28rem).
 */
const PANE_LAYOUT = 'flex-col gap-4 rounded-[38px] px-[22px] pt-[23px] pb-3.5'
const WIDTH = { dialog: 'w-[min(28rem,calc(100%-2rem))]', alert: 'w-[min(20rem,calc(100%-2rem))]' }
/** The buttons inside the pane: capsules as tall as a finger needs. */
const ACTION =
  'inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold whitespace-nowrap outline-none transition-[background-color,scale] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.97] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-40 data-[pending]:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0'
/**
 * Apple's system colours (iOS 26): the main action in systemBlue, white words on it, and a
 * destructive answer in systemRed words on the soft button. Each has its dark-mode value.
 */
const LOOK = {
  quiet: 'bg-current/10 hover:bg-current/15',
  solid: 'bg-[#0088ff] text-white hover:brightness-95 group-data-[glass-tone=dark]/glass:bg-[#0091ff] group-data-[glass-tone=dark]/glass:hover:brightness-110',
  // The soft button's grey under red words (`current` would be red here): the pane's ink at 10%.
  destructive:
    'bg-neutral-900/10 text-[#ff383c] hover:bg-neutral-900/15 group-data-[glass-tone=dark]/glass:bg-white/10 group-data-[glass-tone=dark]/glass:text-[#ff4245] group-data-[glass-tone=dark]/glass:hover:bg-white/15',
}


const props = withDefaults(defineProps<{
  title: string; description?: string; confirmLabel?: string; cancelLabel?: string;
  dim?: number; tint?: number; blur?: number; optics?: GlassOptics; inline?: boolean; modal?: boolean; alert?: boolean;
}>(), { dim: DIM, tint: TINT, blur: BLUR, modal: true, confirmLabel: '确定' })
const model = defineModel<boolean>({ required: true })
const parts = computed(() => props.alert
  ? { root: AlertDialog, backdrop: AlertDialogBackdrop, content: AlertDialogContent, title: AlertDialogTitle, description: AlertDialogDescription, close: AlertDialogClose }
  : { root: Dialog, backdrop: DialogBackdrop, content: DialogContent, title: DialogTitle, description: DialogDescription, close: DialogClose })
const glass = computed<GlassOptics>(() => ({
  ...PANE, ...props.optics, dark: { ...PANE_DARK,
    ...(props.optics?.borderColor ? { borderColor: props.optics.borderColor } : null),
    ...(props.optics?.borderAlpha !== undefined ? { borderAlpha: props.optics.borderAlpha } : null), ...props.optics?.dark },
}))
const place = computed(() => props.inline ? 'absolute z-50' : 'fixed')
const within = computed(() => props.inline ? 'max-h-[calc(100%-2rem)]' : 'max-h-[calc(100dvh-2rem)]')

function commandPeriod(event: KeyboardEvent) {
  if (!event.metaKey || event.key !== '.') return
  event.preventDefault()
  event.currentTarget?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
}
</script>

<template>
  <component :is="parts.root" v-model="model" v-bind="alert ? {} : { modal }">
    <component :is="parts.backdrop" v-if="(alert || modal) && dim > 0"
      data-glass-skip="" class="inset-0 m-0 size-auto border-0 bg-black/(--glass-dialog-dim) p-0 transition-opacity duration-200 ease-out data-[ending-style]:opacity-0 data-[ending-style]:duration-150 data-[starting-style]:opacity-0"
      :class="place" :style="{ '--glass-dialog-dim': Math.min(1, dim) * 100 + '%' }" />
    <component :is="parts.content" data-glass-skip="" :inline="inline" @keydown="commandPeriod">
      <template #render="{ props: contentProps, children }">
        <GlassCard v-bind="contentProps" :tint="tint" :blur="blur" :optics="glass"
          class="group/glass inset-0 m-auto flex h-fit overflow-visible! text-[15px] outline-none"
          :class="[place, within, WIDTH[alert ? 'alert' : 'dialog'], PANE_LAYOUT, MOTION]">
          <component :is="children" />
        </GlassCard>
      </template>
      <span aria-hidden="true" class="pointer-events-none absolute inset-0 -z-[3] rounded-[inherit] shadow-[0_28px_70px_rgb(0_0_0/0.16)]" />
      <component :is="parts.title" class="text-[17px] leading-[22px] font-semibold text-pretty">{{ title }}</component>
      <component :is="parts.description" v-if="description" class="-mt-2.5 text-[15px] leading-5 text-pretty opacity-70">{{ description }}</component>
      <slot />
      <slot name="actions">
        <div class="-mx-2 grid auto-cols-fr grid-flow-col gap-2.5">
          <component :is="parts.close" v-if="cancelLabel" data-glass-pick="" class="glass-native" :class="[ACTION, LOOK.quiet]">{{ cancelLabel }}</component>
          <component :is="parts.close" data-glass-pick="" class="glass-native" :class="[ACTION, LOOK.solid]">{{ confirmLabel }}</component>
        </div>
      </slot>
    </component>
  </component>
</template>
