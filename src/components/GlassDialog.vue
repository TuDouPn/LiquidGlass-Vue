<script setup lang="ts">
// Liquid Glass UI, MIT. Original pane dimensions, frost and motion from glass-dialog.tsx.
import { Dialog, DialogBackdrop, DialogContent, DialogDescription, DialogTitle } from '@ui-sdk/vue/dialog'
import { AlertDialog, AlertDialogBackdrop, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@ui-sdk/vue/alert-dialog'
import { computed, onBeforeUnmount, provide, shallowRef, watch } from 'vue'
import GlassCard from './GlassCard.vue'
import GlassDialogClose from './GlassDialogClose.vue'
import GlassDialogFooter from './GlassDialogFooter.vue'
import { dialogKey, type GlassDialogAction, type GlassDialogVariant } from './dialog-context'
import { panelOptics, panelTintStyle, type GlassOptics } from './upstream/layer'
import { PANEL_DARK, usePanelDark } from './upstream/glass-surface'

const DIM = 0.3
/**
 * The pane's own glass, tuned over a page of text, and the glass of every surface that opens
 * over the page (GlassPopup's surfaces have the same values): Card's saturation with a 60% tint
 * (white on light pages, PANEL_DARK on dark pages), a 10.25 px frost that lets 11% of the sharp page through
 * and is a little heavier at the rim, a bend that stays close to the edge and a card frame.
 */
const TINT = 0.6
const BLUR = 10.25
const PANE: GlassOptics = { frame: true, borderColor: '#000000', borderAlpha: 0, frostMix: 0.89, frostEdge: 1.15, bendDepth: 0.7, bendCurve: 12 }
const PANE_DARK = { borderColor: '#ffffff', borderAlpha: 0 }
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

const props = withDefaults(defineProps<{
  title: string; description?: string; confirmLabel?: string; cancelLabel?: string;
  confirmAction?: GlassDialogAction; onConfirm?: GlassDialogAction; confirmVariant?: GlassDialogVariant;
  pendingLabel?: string; errorLabel?: string; stack?: boolean;
  dim?: number; tint?: number; blur?: number; optics?: GlassOptics; inline?: boolean; modal?: boolean; alert?: boolean;
}>(), { dim: DIM, blur: BLUR, modal: true, confirmLabel: '确定', confirmVariant: 'solid', stack: undefined })
const emit = defineEmits<{ actionError: [error: unknown] }>()
const model = defineModel<boolean>({ required: true })
const parts = computed(() => props.alert
  ? { root: AlertDialog, backdrop: AlertDialogBackdrop, content: AlertDialogContent, title: AlertDialogTitle, description: AlertDialogDescription }
  : { root: Dialog, backdrop: DialogBackdrop, content: DialogContent, title: DialogTitle, description: DialogDescription })
// The SDK owns pending state, dismissal and focus. Scope our error message
// to the same opening so a late rejection cannot affect a reopened dialog.
const failure = shallowRef<{ error: unknown }>()
let session = 0
function reset() {
  session++
  failure.value = undefined
}
watch([model, () => props.alert], reset, { flush: 'sync' })
onBeforeUnmount(reset)
provide(dialogKey, {
  get alert() { return !!props.alert },
  run(action, event, details) {
    failure.value = undefined
    const started = session
    function failed(error: unknown): never {
      if (started === session) {
        failure.value = { error }
        emit('actionError', error)
      }
      throw error
    }
    try {
      const result = action(event, details)
      if (typeof (result as PromiseLike<unknown> | null)?.then === 'function') {
        return Promise.resolve(result).catch(failed)
      }
      return result
    } catch (error) {
      failed(error)
    }
  },
})
const panel = usePanelDark()
const glass = computed(() => panelOptics(PANE, {
  ...PANE_DARK, tintColor: panel.value.color, tint: props.tint,
}, props.optics))
const place = computed(() => props.inline ? 'absolute z-50' : 'fixed')
const within = computed(() => props.inline ? 'max-h-[calc(100%-2rem)]' : 'max-h-[calc(100dvh-2rem)]')

function commandPeriod(event: KeyboardEvent) {
  if (!event.metaKey || event.key !== '.') return
  event.preventDefault()
  event.currentTarget?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
}
</script>

<template>
  <component :is="parts.root" v-model="model" :pending-announcement="pendingLabel" v-bind="alert ? {} : { modal }">
    <component :is="parts.backdrop" v-if="(alert || modal) && dim > 0"
      data-glass-skip="" class="inset-0 m-0 size-auto border-0 bg-black/(--glass-dialog-dim) p-0 transition-opacity duration-200 ease-out data-[ending-style]:opacity-0 data-[ending-style]:duration-150 data-[starting-style]:opacity-0"
      :class="place" :style="{ '--glass-dialog-dim': Math.min(1, dim) * 100 + '%' }" />
    <component :is="parts.content" data-glass-skip="" :inline="inline" @keydown="commandPeriod">
      <template #render="{ props: contentProps, children }">
        <GlassCard surface="liquid" v-bind="contentProps" :tint="tint ?? TINT" :blur="blur" :optics="glass"
          :data-glass-panel-gray="panel === PANEL_DARK.controls ? '' : undefined"
          class="group/glass inset-0 m-auto box-border flex h-fit overflow-visible! text-[15px] outline-none"
          :style="panel === PANEL_DARK.controls ? panelTintStyle(glass) : undefined"
          :class="[place, within, WIDTH[alert ? 'alert' : 'dialog'], PANE_LAYOUT, MOTION]">
          <component :is="children" />
        </GlassCard>
      </template>
      <template #default="{ state }">
        <span aria-hidden="true" class="pointer-events-none absolute inset-0 -z-[3] rounded-[inherit] shadow-[0_28px_70px_rgb(0_0_0/0.16)]" />
        <!-- Give forms their own scroll area. Plain messages keep the original flex layout. -->
        <div class="[overflow-wrap:anywhere]" :class="$slots.default || failure
          ? '-mx-[22px] -my-1 flex min-h-0 flex-col gap-4 overflow-auto px-[22px] py-1'
          : 'contents'">
          <component :is="parts.title" class="text-[17px] leading-[22px] font-semibold text-pretty">{{ title }}</component>
          <component :is="parts.description" v-if="description" class="-mt-2.5 text-[15px] leading-5 text-pretty opacity-70">{{ description }}</component>
          <slot :pending="state.pending" />
          <div v-if="failure && (errorLabel || $slots.error)" role="alert" class="text-sm">
            <slot name="error" :error="failure.error">{{ errorLabel }}</slot>
          </div>
        </div>
        <slot name="actions" :pending="state.pending">
          <GlassDialogFooter :stack="stack">
            <GlassDialogClose v-if="cancelLabel" :aria-disabled="state.pending || undefined">{{ cancelLabel }}</GlassDialogClose>
            <GlassDialogClose :action="confirmAction ?? onConfirm" :variant="confirmVariant" :pending-label="pendingLabel">
              {{ confirmLabel }}
            </GlassDialogClose>
          </GlassDialogFooter>
        </slot>
      </template>
    </component>
  </component>
</template>
