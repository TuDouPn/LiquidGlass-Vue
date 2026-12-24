<script setup lang="ts">
import type { GlassSurface } from './upstream/glass-surface'
// Liquid Glass UI, MIT. Original droplet, label and pulse settings from glass-action-button.tsx at 476bd84.
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch, type CSSProperties } from 'vue'
import GlassLayer from './upstream/GlassLayer.vue'
import type { GlassMaterial } from './upstream/layer'
import { sweepFrom, sweepPage, type SWEEP, type SweepFrom } from './upstream/glass-sweep'

export type GlassActionState = 'idle' | 'pending' | 'success'

/** The page's turn on a success: `sweepPage`'s own options, with the action as its work. */
export type GlassActionSweep = {
  /**
   * Turns the page as the band leaves: a navigation, or a state update (flushed for you). It runs
   * inside a view transition, so the new page has to be there when it returns or resolves.
   * Left out, the band crosses the page as it is, and the button's success is what has changed.
   */
  change?: () => unknown
  /** Where the band comes from: a side of the screen, or `center`, a ring out of the button. Default: `SWEEP.from`. */
  from?: SweepFrom
  /** Four colours of your own (hex), from the back of the band's wake to its front; `null` is the kit's palette. Default: `SWEEP.colors`. */
  colors?: readonly string[] | null
  /** Numbers of `SWEEP` for this button's turn alone (a palette of its own, say), as `sweepPage` takes them. `from` and `colors` win over it. */
  tune?: Partial<typeof SWEEP>
}

// The droplet is as tall as the button. Apart, the body keeps 1.625 × that free at its end
// (droplet + gap); merged, just the icon's slot (below). The difference is a spacer that springs
// closed (a child, so the glass re-reading the host's colours never cuts its transition).
const sizes = {
  sm: { host: 'h-8 pl-4 text-[13px]', drop: 'size-8 [&_svg]:size-3.5', apart: 52, merged: 30, cap: 32 },
  md: { host: 'h-10 pl-5 text-sm', drop: 'size-10 [&_svg]:size-4', apart: 65, merged: 36, cap: 40 },
  lg: { host: 'h-12 pl-6 text-[15px]', drop: 'size-12 [&_svg]:size-[18px]', apart: 78, merged: 42, cap: 48 },
}
// Merged, the icon is no longer a droplet of its own: it sits by the label as an icon in a
// button does. What is drawn of it ends 5/6 of the left padding from the edge (16 → 13,
// 20 → 17, 24 → 20: a round end needs less room beside an icon than beside text) and starts a
// third of the left padding after the label. `merged` is that slot, measured on the icon's box
// (what is drawn sits an eighth of it inside); the icon moves this far in from the droplet's centre.
const MERGED_SHIFT = 3

const fallback: Record<GlassMaterial, string> = {
  // Text follows the glass's own tone once it draws, so it reads on any backdrop.
  clear:
    'border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
  tinted: '',
}

// Letter by letter: each letter takes 0.25s on a strong ease-out (Emil Kowalski's timing) and
// starts 0.01s after the one before it, whatever the page's tempo.
const LETTER = { duration: 0.25, gap: 0.01 }
// A label in one piece takes 0.25s (glass-in, at the quick tempo the host always has); the check has drawn itself 0.54s in (glass-draw).
const RISE = 0.25
const CHECK = 0.54
// On a success the glass stays swollen until the label and the check are in, and this much longer (seconds).
const SUCCESS_WAIT = 0.6
const LETTERS_CSS = `
@keyframes glass-letter{from{opacity:0;filter:blur(10px) brightness(0)}}
[data-glass-letter]{animation:glass-letter var(--glass-letter-time,.4s) var(--glass-letter-ease,ease-out) both;animation-delay:calc(var(--glass-c,0) * .01s)}
@keyframes glass-fade{from{opacity:0}}
@media (prefers-reduced-motion:reduce){[data-glass-letter]{animation:glass-fade .15s ease-out both}}
`

// The label's box fades out at its edges instead of cutting what is in it (a letter's blur).
const fade = (to: string) => `linear-gradient(${to},transparent,#000 8px,#000 calc(100% - 8px),transparent)`
const LABEL_MASK: CSSProperties = {
  maskImage: `${fade('to right')},${fade('to bottom')}`,
  maskComposite: 'intersect',
  WebkitMaskImage: `${fade('to right')},${fade('to bottom')}`,
  WebkitMaskComposite: 'source-in',
}

// When the action succeeds the glass swells once (GlassLayer's `pulse`): the label and the icon stretch with it.
const BEND: CSSProperties = { scale: 'var(--glass-bend, 1)' }

const ease = 'duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none'

const svg = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const
// Optically centred: the head carries the weight, so the arrow sits one unit left of the
// box centre and reads as centred in the droplet.

const props = withDefaults(defineProps<{
  surface?: GlassSurface
  action?: () => unknown; onAction?: () => unknown; label?: string; pendingLabel?: string; successLabel?: string;
  errorLabel?: string; retryLabel?: string; resetAfter?: number; resetKey?: unknown; sweep?: boolean | GlassActionSweep;
  material?: GlassMaterial; size?: 'sm' | 'md' | 'lg'; tint?: number; disabled?: boolean;
  focusableWhenDisabled?: boolean
  type?: 'button' | 'submit' | 'reset';
}>(), { label: '继续', resetAfter: 0, sweep: false, material: 'clear', size: 'md', type: 'button' })
const emit = defineEmits<{ success: []; error: [error: unknown]; actionError: [error: unknown] }>()
const state = ref<GlassActionState>('idle')
const failed = ref(false)
const touched = ref(false)
const landed = ref(0)
const labelWidth = ref<number>()
const sizer = shallowRef<HTMLSpanElement>()
let alive = true
let runId = 0
let cancelWait: (() => void) | undefined

const s = computed(() => sizes[props.size])
const label = computed(() => {
  if (state.value === 'pending') return props.pendingLabel
  if (state.value === 'success') return props.successLabel
  if (failed.value) return props.errorLabel ?? props.retryLabel
  return undefined
})
const visibleLabel = computed(() => label.value ?? props.label)
const announcement = computed(() => label.value ?? '')
const pulseHold = computed(() => {
  const entrance = !touched.value ? 0 : LETTER.duration + LETTER.gap * Math.max(0, Array.from(visibleLabel.value).length - 1)
  return Math.max(entrance, touched.value ? CHECK : 0) + SUCCESS_WAIT
})

onMounted(() => {
  if (document.getElementById('liquid-glass-letters')) return
  const style = document.createElement('style')
  style.id = 'liquid-glass-letters'
  style.textContent = LETTERS_CSS
  document.head.append(style)
})
onUnmounted(() => {
  alive = false
  cancelWait?.()
})
watch(sizer, (element, _, cleanup) => {
  if (!element) return
  const resize = new ResizeObserver(() => { labelWidth.value = element.offsetWidth })
  resize.observe(element)
  cleanup(() => resize.disconnect())
}, { flush: 'post' })
watch([state, () => props.resetAfter], ([phase, delay], _, cleanup) => {
  if (phase !== 'success' || !delay) return
  const timer = setTimeout(() => { state.value = 'idle' }, delay)
  cleanup(() => clearTimeout(timer))
})
function reset() {
  runId++
  cancelWait?.()
  cancelWait = undefined
  state.value = 'idle'
  failed.value = false
}
watch(() => props.resetKey, reset)
defineExpose({ reset })

function run(event: MouseEvent) {
  const host = event.currentTarget as HTMLButtonElement
  const action = props.onAction ?? props.action
  if (state.value !== 'idle' || props.disabled) {
    event.preventDefault()
    return
  }
  if (!action) return
  const id = ++runId
  const current = () => alive && id === runId
  touched.value = true
  failed.value = false
  state.value = 'pending'
  // Let a waiting sweep release the button on reset, even if the request never settles.
  // The caller still owns the request. Its eventual result is safely consumed.
  const work = new Promise<unknown>((resolve, reject) => {
    cancelWait = () => reject(new Error('Action reset'))
    Promise.resolve(action()).then(resolve, reject)
  })
  const land = () => {
    if (!current()) return
    cancelWait = undefined
    state.value = 'success'
    landed.value++
    emit('success')
  }
  const fail = (error: unknown) => {
    if (!current()) return
    cancelWait = undefined
    state.value = 'idle'
    failed.value = true
    emit('actionError', error)
    emit('error', error)
  }
  const turn = props.sweep === true ? {} : props.sweep || null
  if (!turn) return void work.then(land, fail)
  const change = async () => {
    land()
    if (!current()) return
    const result = await turn.change?.()
    await nextTick()
    return result
  }
  const from = sweepFrom(host, turn.from)
  if (props.material === 'clear') from.under = null
  if (sweepPage({ ...from, colors: turn.colors, tune: turn.tune, work, change })) void work.catch(fail)
  else void work.then(change, fail)
}
</script>

<template>
  <button :type="type" data-glass-host="" data-glass-tempo="quick" :data-state="state"
    :aria-busy="state === 'pending'" :aria-disabled="state !== 'idle' || disabled || undefined" :disabled="disabled && !focusableWhenDisabled" :data-disabled="disabled || undefined" @click="run"
    :style="{ paddingRight: s.merged + 'px' }"
    class="glass-native inline-flex shrink-0 cursor-pointer items-center rounded-full font-semibold whitespace-nowrap select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-default data-[disabled]:opacity-40"
    :class="[s.host, fallback[material]]">
    <GlassLayer :surface="surface" :material="material" :tint="tint" :droplet="state === 'idle' ? 'apart' : 'merged'" :pulse="landed" :pulse-hold="pulseHold" />
    <!-- The measured width is for the text. Keep the blur padding outside it even with a global box-sizing reset. -->
    <span aria-hidden="true" class="relative -m-4 inline-flex overflow-hidden p-4 transition-[width]"
      :class="ease" :style="{ boxSizing: 'content-box', width: labelWidth === undefined ? undefined : labelWidth + 'px', ...LABEL_MASK, ...BEND }">
      <span ref="sizer" class="invisible absolute">
        <slot v-if="label === undefined">{{ visibleLabel }}</slot><template v-else>{{ visibleLabel }}</template>
      </span>
      <span v-if="label !== undefined || !$slots.default" :key="state">
        <span v-for="(char, index) in Array.from(visibleLabel)" :key="index" :data-glass-letter="touched ? '' : undefined"
          :style="{ '--glass-c': index }">{{ char }}</span>
      </span>
      <span v-else :key="state + '-slot'" :data-glass-in="touched ? '' : undefined"><slot /></span>
    </span>
    <span aria-hidden="true" class="shrink-0 transition-[width]" :class="ease"
      :style="{ width: (state === 'idle' ? s.apart - s.merged : 0) + 'px' }" />
    <span v-if="state === 'idle'" aria-hidden="true" data-glass-fallback=""
      class="pointer-events-none absolute inset-y-2 w-px bg-current opacity-20" :style="{ right: s.cap + 'px' }" />
    <span aria-hidden="true" data-glass-drop="" class="pointer-events-none absolute top-0 right-0 flex items-center justify-center transition-[translate] [&_svg]:shrink-0"
      :class="[ease, s.drop]" :style="{ ...BEND, translate: state === 'idle' ? undefined : -MERGED_SHIFT + 'px' }">
      <span :key="state" class="flex" :data-glass-in="touched ? '' : undefined">
        <svg v-if="state === 'pending'" v-bind="svg" stroke-width="2.5" data-glass-spin=""><path d="M21 12a9 9 0 1 1-6.22-8.56" /></svg>
        <svg v-else-if="state === 'success'" v-bind="svg" stroke-width="2.5"><path data-glass-draw="" d="M4.5 12.75l6 6 9-13.5" /></svg>
        <slot v-else name="icon"><svg v-bind="svg" stroke-width="2"><path d="M4 12h14" /><path d="m11 5 7 7-7 7" /></svg></slot>
      </span>
    </span>
    <span class="sr-only"><slot>{{ props.label }}</slot></span>
    <span role="status" class="sr-only">{{ announcement }}</span>
  </button>
</template>
