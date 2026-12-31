<script setup lang="ts">
// Liquid Glass UI, MIT. Original track, lens and physics from RangeSlider.tsx at 476bd84.
import { clamp, decimalsOf, maxOnGrid, numberFormatter, scrubTo, stepBy, stepFromKey } from '@ui-sdk/core/number'
import { computed, nextTick, ref, useId, watch, type FunctionalComponent } from 'vue'
import GlassCounter from './GlassCounter.vue'
import { useFieldsetGuard } from './useFieldsetGuard'
import { drawTrack, scaleOptics } from './upstream/controls/glass/draw'
import { PRESS, pressedLens, sliderOptics, stepSpring, saturate, type Spring } from './upstream/controls/glass/physics'
import { useGlassCanvas } from './upstream/controls/glass/useGlassCanvas'
import { glassTokens } from './upstream/controls/glass/tokens'

// The hero slider's design units (params.ts / engine.ts).
const TRACK = 32
const LENS = { w: 245, h: 120 }
const REST = { w: 132, h: 68 }
const PRESS_LEAD = 22
/** The smallest `lensScale`: a held lens as tall as the thumb at rest. Above 1 it would leave the canvas. */
const MIN_LENS = REST.h / LENS.h
const MARGIN = { x: 80, top: 80, bottom: 220 }
const trackHeights = { sm: 8, md: 12, lg: 18, xl: 26 }
const valueFormat = { useGrouping: false, maximumFractionDigits: 20 }


const props = withDefaults(defineProps<{
  label?: string; min?: number; max?: number; step?: number; name?: string; disabled?: boolean;
  theme?: 'light' | 'dark'; color?: string; size?: 'sm' | 'md' | 'lg' | 'xl'; showValue?: boolean;
  rollValue?: boolean
  restFrost?: number; lensScale?: number; refraction?: number; dispersion?: number; rimIntensity?: number;
  magnification?: number; motionStretch?: number; motionSmoothing?: number; pressSpeed?: number; pressBounce?: number;
}>(), { label: '音量', min: 0, max: 100, step: 1, size: 'md', showValue: true, restFrost: 1, lensScale: 1,
  refraction: 37, dispersion: .12, rimIntensity: .55, magnification: 0, motionStretch: 3, motionSmoothing: 30,
  pressSpeed: PRESS.omega, pressBounce: 1 - PRESS.zeta,
})
const current = defineModel<number>({ required: true })
// A single thumb needs one native range. Keep the SDK's numeric rules,
// but don't re-render its multi-thumb state tree on every pointer move.
const inputId = useId()
const rangeInput = ref<HTMLInputElement>()
const range = computed(() => ({
  min: props.min, max: props.max, step: props.step > 0 ? props.step : 1,
  largeStep: (props.max - props.min) / 10,
}))
const upper = computed(() => maxOnGrid(range.value))
const formatter = computed(() => numberFormatter(undefined, {
  maximumFractionDigits: Math.max(3, decimalsOf(range.value.step), decimalsOf(range.value.min)),
}))
// Project the parent's value onto the native range without writing it back.
const bounded = computed(() => {
  const { min, step } = range.value
  const value = clamp(current.value, min, upper.value)
  // Avoid repeating SDK rounding for ordinary integer drag samples.
  const aligned = Number.isInteger(value) && Number.isInteger(min) && Number.isInteger(step) && (value - min) % step === 0
  const snapped = aligned ? value : scrubTo(value, range.value).value
  return snapped === 0 ? 0 : snapped
})
function onKeyDown(event: KeyboardEvent) {
  const input = event.currentTarget as HTMLInputElement
  if (event.defaultPrevented || input.matches(':disabled')) return
  const move = stepFromKey(event, {
    orientation: 'horizontal',
    dir: getComputedStyle(input).direction === 'rtl' ? 'rtl' : 'ltr',
  })
  if (!move) return
  event.preventDefault()
  current.value = stepBy(bounded.value, move, range.value)
}
function onInput(event: Event) {
  const input = event.currentTarget as HTMLInputElement
  if (!input.matches(':disabled')) current.value = scrubTo(input.valueAsNumber, range.value).value
  // Also reconcile a rejected or transformed screen-reader adjustment.
  void nextTick(() => { input.value = String(bounded.value) })
}
// Dragging changes the spring target, not the track geometry or lens optics.
// Keep it outside layout so useGlassCanvas can retain the view callbacks.
const fraction = computed(() => {
  const span = upper.value - props.min
  return span > 0 ? (bounded.value - props.min) / span : 0
})
const width = ref<number>()
const trackUnit = computed(() => trackHeights[props.size] / TRACK)
const areaH = computed(() => REST.h * trackUnit.value + 8)
// ResizeObserver normally supplies the first size before the renderer
// loads. A cached renderer or an early press can need it sooner.
function measuredWidth(): number {
  return width.value ?? canvasRef.value?.parentElement?.offsetWidth ?? 0
}
const layout = computed(() => {
  const { lensScale, refraction, dispersion, rimIntensity, magnification } = props
  const areaW = measuredWidth()
  const unit = trackUnit.value
  const length = Math.max(areaW / unit, 1)
  const scale = Math.min(1, Math.max(MIN_LENS, lensScale)) || 1
  const full = { ...sliderOptics, refraction, dispersion, rimIntensity, magnification }
  const optics = scale === 1 ? full : scaleOptics(full, scale)
  const held = scale === 1 ? LENS : { w: LENS.w * scale, h: LENS.h * scale }
  return { areaW, unit, length, scale, optics, held }
})
const fallbackThumb = computed(() => {
  const unit = trackUnit.value
  const width = REST.w * unit
  return {
    width: width + 'px',
    height: REST.h * unit + 'px',
    left: `clamp(min(50%, ${width / 2}px), ${fraction.value * 100}%, calc(100% - ${width / 2}px))`,
  }
})
const sim = { value: { x: fraction.value, v: 0 } as Spring, press: { x: 0, v: 0 } as Spring, stretch: 0, pressed: false }
let drag: { id: number; startX: number; startFraction: number; before: number; moved: boolean } | null = null

function glassCenter() {
  const { length, scale, optics, held } = layout.value
  const lens = pressedLens(sim.press.x, REST, held, props.restFrost, optics)
  // Without WebGL, the fallback follows the bound value directly.
  if (!ready.value) return { lens, x: Math.min(length - REST.w / 2, Math.max(REST.w / 2, fraction.value * length)) }
  const pc = saturate(sim.press.x)
  const inset = lens.hx * (1 - 0.44 * pc)
  return { lens, x: Math.min(length - inset, Math.max(inset, sim.value.x * length - PRESS_LEAD * scale * pc)) }
}

const { canvasRef, ready, invalidate, flushDrag, canvasColor } = useGlassCanvas(() => {
  const { areaW, unit, length } = layout.value
  const { motionSmoothing, motionStretch, pressBounce, pressSpeed } = props
  const smoothing = Math.max(motionSmoothing, 0.01)
  const speed = Math.max(pressSpeed, 0.01)
  const zeta = Math.min(1, Math.max(0.05, 1 - pressBounce))
  return {
    width: areaW + MARGIN.x * 2 * unit,
    fitWidth: true,
    height: (MARGIN.top + MARGIN.bottom) * unit,
    unit,
    cursorLight: true,
    step(dt, reduced) {
      const target = fraction.value
      const s = sim
      const pressTarget = s.pressed ? 1 : 0
      // Other controls share the frame loop. Only skip exact rest, including
      // velocity and the stretch tail, so quick reversals behave identically.
      if (s.value.x === target && s.value.v === 0 && s.press.x === pressTarget && s.press.v === 0 && s.stretch === 0) return false
      if (reduced) {
        s.value = { x: target, v: 0 }
        s.press = { x: pressTarget, v: 0 }
        s.stretch = 0
        return false
      }
      const moving = stepSpring(s.value, target, smoothing, 1, dt)
      // Velocity-driven squash & stretch
      const velocity = s.value.v * length
      const stretch = Math.max(-0.04, Math.min(0.04, velocity * 3e-5 * motionStretch))
      s.stretch += (stretch - s.stretch) * Math.min(1, dt * 18)
      const pressing = stepSpring(s.press, pressTarget, speed, zeta, dt)
      return moving || pressing || Math.abs(s.stretch) > 1e-4
    },
    draw(bg, tokens) {
      const s = sim
      drawTrack(bg, {
        x: MARGIN.x * unit,
        y: MARGIN.top * unit,
        length: areaW,
        height: TRACK * unit,
        fillEnd: (MARGIN.x + s.value.x * length) * unit,
        track: tokens.track,
        accent: canvasColor() ?? tokens.accent,
      })
      const { lens, x } = glassCenter()
      return {
        ...lens,
        x: MARGIN.x + x,
        y: MARGIN.top,
        stretchX: 1 + Math.abs(s.stretch),
        stretchY: 1 - Math.abs(s.stretch) * 0.45,
        shiftX: s.stretch * -60,
        // The resting thumb is a white pill in both themes; it turns to glass only while held.
        frostCenter: '#ffffff',
        frostEdge: '#e9ebef',
      }
    },
  }
}, () => props.color)

// Revealing the canvas only removes this slot. It does not require
// patching the whole slider and its form bindings a second time.
const Fallback: FunctionalComponent = (_, { slots }) => ready.value ? null : slots.default?.()

watch(canvasRef, (canvas, _, cleanup) => {
  const track = canvas?.parentElement
  if (!track) return
  // Width belongs to the canvas, not the SDK field. Measuring it must
  // not schedule another component render for every mounted slider.
  const observer = new ResizeObserver(() => {
    const next = track.offsetWidth
    if (next === width.value) return
    width.value = next
    invalidate()
  })
  observer.observe(track)
  cleanup(() => {
    endSampling()
    observer.disconnect()
    width.value = undefined
  })
}, { flush: 'post' })

const setFraction = (f: number, move?: PointerEvent) => {
  const { min } = range.value
  const raw = min + saturate(f) * (upper.value - min)
  invalidate(move)
  current.value = scrubTo(raw, range.value).value
}
const localX = (e: PointerEvent) => e.clientX - (e.currentTarget as HTMLElement).getBoundingClientRect().left
const fieldsets = useFieldsetGuard(endDrag)

const onPointerDown = (e: PointerEvent) => {
  if (props.disabled || e.button !== 0 || drag) return
  const { areaW, unit, length } = layout.value
  if (!areaW || !rangeInput.value || !fieldsets.start(rangeInput.value)) return
  const before = current.value
  const track = e.currentTarget as HTMLElement
  track.setPointerCapture(e.pointerId)
  sim.pressed = true
  const x = localX(e)
  // At rest only the thumb bounds matter. Compute the full optics once,
  // when painting. During a reversal hit-test the moving glass instead.
  const moving = ready.value && sim.press.x !== 0 ? glassCenter() : null
  const half = moving?.lens.hx ?? REST.w / 2
  const position = ready.value ? sim.value.x : fraction.value
  const gx = moving?.x ?? Math.min(length - half, Math.max(half, position * length))
  let start = fraction.value
  // Clicked the track rather than the glass: jump there, then drag relative to it.
  const jump = Math.abs(x / unit - gx) > half + 8
  if (jump) {
    start = x / areaW
    setFraction(start)
  }
  drag = { id: e.pointerId, startX: x, startFraction: start, before, moved: false }
  e.preventDefault()
  if (!jump) invalidate(e)
}
// Start after the first horizontal move. Some touch devices deliver a
// sample before pointermove, giving Vue time to commit the new value before
// the animation frame. Process at most one early sample per move.
let sampling: HTMLElement | undefined
let pending: PointerEvent | undefined
function endSampling() {
  sampling?.removeEventListener('pointerrawupdate', onRawMove)
  sampling = pending = undefined
}
function onRawMove(event: Event) {
  const e = event as PointerEvent
  if (!drag?.moved || pending || e.pointerType !== 'touch' || drag.id !== e.pointerId) return
  pending = e
  moveThumb(e)
  // A controlled slider can clamp or reject the sample. Wait for its owner
  // and drop the early paint if the drag ended or a regular move arrived.
  void nextTick(() => {
    if (pending === e) flushDrag(e)
  })
}
function onPointerMove(e: PointerEvent) {
  if (e.pointerId !== drag?.id) return
  const raw = pending
  pending = undefined
  // The raw sample already marked this view dirty or painted it.
  if (raw && raw.clientX === e.clientX && raw.timeStamp === e.timeStamp) return
  moveThumb(e)
  if (!sampling && drag?.moved && e.pointerType === 'touch' && 'onpointerrawupdate' in window) {
    sampling = e.currentTarget as HTMLElement
    sampling.addEventListener('pointerrawupdate', onRawMove, { passive: true })
  }
}
function moveThumb(e: PointerEvent) {
  const d = drag
  if (!d || e.pointerId !== d.id) return
  const { areaW } = layout.value
  const dx = localX(e) - d.startX
  if (Math.abs(dx) > 3) d.moved = true
  setFraction(d.startFraction + dx / areaW, e)
}
const onPointerUp = (e: PointerEvent) => {
  const d = drag
  if (!d || e.pointerId !== d.id) return
  // A touch the page took for a scroll leaves the value as it found it.
  if (e.type === 'pointercancel' && !d.moved) current.value = d.before
  endDrag()
}
function endDrag() {
  fieldsets.stop()
  endSampling()
  drag = null
  sim.pressed = false
  invalidate()
}

watch(() => props.disabled, disabled => {
  if (disabled && drag) endDrag()
}, { flush: 'sync' })
</script>

<template>
  <div data-slot="field" :data-theme="theme" class="flex w-full max-w-md flex-col gap-2">
    <div v-if="label || showValue" class="flex items-center px-1 text-[13px] font-medium" :class="label ? 'justify-between' : 'justify-end'">
      <label v-if="label" :for="inputId" class="text-neutral-900 dark:text-white">{{ label }}</label>
      <GlassCounter v-if="showValue && rollValue" :value="bounded" follow
        :format="valueFormat" class="text-neutral-600 dark:text-neutral-400" />
      <span v-else-if="showValue" class="text-neutral-600 dark:text-neutral-400 tabular-nums">{{ bounded }}</span>
    </div>
    <div role="group" data-slot="slider" data-orientation="horizontal" :data-disabled="disabled ? '' : undefined"
      class="flex items-center gap-4 text-neutral-600 dark:text-neutral-400">
      <slot name="start-icon" />
      <div data-slot="slider-track" data-orientation="horizontal" :data-disabled="disabled ? '' : undefined"
        @pointerdown="onPointerDown" @pointermove.passive="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerUp" @lostpointercapture="onPointerUp"
        class="relative flex-1 cursor-grab touch-pan-y [-webkit-tap-highlight-color:transparent] rounded-full select-none active:cursor-grabbing has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-[#3291FF]"
        :style="{ height: areaH + 'px' }">
        <Fallback>
          <span aria-hidden="true" class="pointer-events-none absolute inset-0">
            <span class="absolute inset-x-0 top-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-[#c6c5c9] dark:bg-[#34353b]"
              :style="{ height: TRACK * trackUnit + 'px', backgroundColor: theme && glassTokens[theme].track }">
              <span class="absolute inset-y-0 left-0 rounded-full"
                :style="{ width: fraction * 100 + '%', backgroundColor: color ?? glassTokens.light.accent }" />
            </span>
            <span class="absolute top-1/2 box-border max-w-full -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/10 bg-white shadow-sm"
              :style="fallbackThumb" />
          </span>
        </Fallback>
        <canvas v-memo="[trackUnit]" ref="canvasRef" width="0" height="0" aria-hidden="true" class="pointer-events-none absolute"
          :style="{ left: -MARGIN.x * trackUnit + 'px', top: areaH / 2 - MARGIN.top * trackUnit + 'px',
            height: (MARGIN.top + MARGIN.bottom) * trackUnit + 'px' }" />
        <div data-slot="slider-thumb" data-index="0" data-orientation="horizontal" class="pointer-events-none absolute size-px"
          style="top:50%;margin-inline-start:-0.5px;translate:0 -50%"
          :style="{ insetInlineStart: fraction * 100 + '%' }">
          <input ref="rangeInput" :id="inputId" data-slot="slider-thumb-input" role="slider" type="range" aria-orientation="horizontal"
            :min="min" :max="upper" :step="range.step" :disabled="disabled" :value="bounded"
            :defaultValue="bounded" :aria-valuetext="formatter.format(bounded)"
            style="position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0;opacity:0;pointer-events:none"
            @keydown="onKeyDown" @input="onInput" />
        </div>
      </div>
      <slot name="end-icon" />
      <input v-if="name" type="hidden" :name="name" :disabled="disabled" :value="bounded" />
    </div>
  </div>
</template>
