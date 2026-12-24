<script setup lang="ts">
// Liquid Glass UI, MIT. Original track, lens and physics from RangeSlider.tsx at 476bd84.
import { Field, FieldLabel } from '@ui-sdk/vue/field'
import { Slider, SliderThumb, SliderTrack } from '@ui-sdk/vue/slider'
import { scrubTo } from '@ui-sdk/core/number'
import { computed, ref, watch } from 'vue'
import GlassCounter from './GlassCounter.vue'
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
const displayValue = computed(() => current.value === 0 ? 0 : current.value)
const width = ref(0)
const layout = computed(() => {
  const { size, min, max, lensScale, refraction, dispersion, rimIntensity, magnification } = props
  const areaW = width.value
  const unit = trackHeights[size] / TRACK
  const length = Math.max(areaW / unit, 1)
  const areaH = REST.h * unit + 8
  const fraction = max > min ? saturate((current.value - min) / (max - min)) : 0
  const scale = Math.min(1, Math.max(MIN_LENS, lensScale)) || 1
  const full = { ...sliderOptics, refraction, dispersion, rimIntensity, magnification }
  const optics = scale === 1 ? full : scaleOptics(full, scale)
  const held = scale === 1 ? LENS : { w: LENS.w * scale, h: LENS.h * scale }
  return { areaW, unit, areaH, length, fraction, scale, optics, held }
})
const fallbackThumb = computed(() => {
  const { unit, fraction } = layout.value
  const width = REST.w * unit
  return {
    width: width + 'px',
    height: REST.h * unit + 'px',
    left: `clamp(min(50%, ${width / 2}px), ${fraction * 100}%, calc(100% - ${width / 2}px))`,
  }
})
const sim = { value: { x: layout.value.fraction, v: 0 } as Spring, press: { x: 0, v: 0 } as Spring, stretch: 0, pressed: false }
let drag: { id: number; startX: number; startFraction: number; before: number; moved: boolean } | null = null

function glassCenter() {
  const { length, scale, optics, held, fraction } = layout.value
  const lens = pressedLens(sim.press.x, REST, held, props.restFrost, optics)
  // Without a running renderer the springs do not advance. Hit-test the visible thumb.
  if (!ready.value) return { lens, x: Math.min(length - REST.w / 2, Math.max(REST.w / 2, fraction * length)) }
  const pc = saturate(sim.press.x)
  const inset = lens.hx * (1 - 0.44 * pc)
  return { lens, x: Math.min(length - inset, Math.max(inset, sim.value.x * length - PRESS_LEAD * scale * pc)) }
}

const { canvasRef, ready, invalidate } = useGlassCanvas(() => {
  const { areaW, unit } = layout.value
  return {
    width: areaW + MARGIN.x * 2 * unit,
    height: (MARGIN.top + MARGIN.bottom) * unit,
    unit,
    cursorLight: true,
    step(dt, reduced) {
      const { length, fraction } = layout.value
      const { motionSmoothing, motionStretch, pressBounce, pressSpeed } = props
      const s = sim
      const pressTarget = s.pressed ? 1 : 0
      if (reduced) {
        s.value = { x: fraction, v: 0 }
        s.press = { x: pressTarget, v: 0 }
        s.stretch = 0
        return false
      }
      const moving = stepSpring(s.value, fraction, Math.max(motionSmoothing, 0.01), 1, dt)
      // Velocity-driven squash & stretch
      const speed = s.value.v * length
      const stretch = Math.max(-0.04, Math.min(0.04, speed * 3e-5 * motionStretch))
      s.stretch += (stretch - s.stretch) * Math.min(1, dt * 18)
      const zeta = Math.min(1, Math.max(0.05, 1 - pressBounce))
      const pressing = stepSpring(s.press, pressTarget, Math.max(pressSpeed, 0.01), zeta, dt)
      return moving || pressing || Math.abs(s.stretch) > 1e-4
    },
    draw(bg, _fg, tokens) {
      const { unit, length, areaW } = layout.value
      const { color } = props
      const s = sim
      drawTrack(bg, {
        x: MARGIN.x * unit,
        y: MARGIN.top * unit,
        length: areaW,
        height: TRACK * unit,
        fillEnd: (MARGIN.x + s.value.x * length) * unit,
        track: tokens.track,
        accent: color ?? tokens.accent,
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
})

watch(canvasRef, (canvas, _, cleanup) => {
  const track = canvas?.parentElement
  if (!track) return
  const measure = () => { width.value = track.offsetWidth }
  measure()
  const observer = new ResizeObserver(measure)
  observer.observe(track)
  cleanup(() => observer.disconnect())
}, { flush: 'post' })

const setFraction = (f: number) => {
  const { min, max, step } = props
  const raw = min + saturate(f) * (max - min)
  current.value = scrubTo(raw, { min, max, step }).value
  invalidate()
}
const localX = (e: PointerEvent) => e.clientX - (e.currentTarget as HTMLElement).getBoundingClientRect().left

const onPointerDown = (e: PointerEvent) => {
  if (props.disabled || e.button !== 0 || drag) return
  const { areaW, fraction, unit } = layout.value
  if (!areaW) return
  const before = current.value
  const track = e.currentTarget as HTMLElement
  track.setPointerCapture(e.pointerId)
  sim.pressed = true
  invalidate()
  const x = localX(e)
  const { lens, x: gx } = glassCenter()
  let start = fraction
  // Clicked the track rather than the glass: jump there, then drag relative to it.
  if (Math.abs(x / unit - gx) > lens.hx + 8) {
    start = x / areaW
    setFraction(start)
  }
  drag = { id: e.pointerId, startX: x, startFraction: start, before, moved: false }
  e.preventDefault()
}
const onPointerMove = (e: PointerEvent) => {
  const d = drag
  if (!d || e.pointerId !== d.id) return
  const { areaW } = layout.value
  const dx = localX(e) - d.startX
  if (Math.abs(dx) > 3) d.moved = true
  setFraction(d.startFraction + dx / areaW)
}
const onPointerUp = (e: PointerEvent) => {
  const d = drag
  if (d && e.pointerId !== d.id) return
  // A touch the page took for a scroll leaves the value as it found it.
  if (d && e.type === 'pointercancel' && !d.moved) current.value = d.before
  drag = null
  sim.pressed = false
  invalidate()
}

watch(() => props.disabled, disabled => {
  if (!disabled || !drag) return
  drag = null
  sim.pressed = false
  invalidate()
}, { flush: 'sync' })
</script>

<template>
  <Field :data-theme="theme" class="flex w-full max-w-md flex-col gap-2">
    <div v-if="label || showValue" class="flex items-center justify-between px-1 text-[13px] font-medium">
      <FieldLabel class="text-neutral-900 dark:text-white">{{ label }}</FieldLabel>
      <GlassCounter v-if="showValue && rollValue" :value="displayValue" follow
        :format="valueFormat" class="text-neutral-600 dark:text-neutral-400" />
      <span v-else-if="showValue" class="text-neutral-600 dark:text-neutral-400 tabular-nums">{{ displayValue }}</span>
    </div>
    <Slider :value="current" :min="min" :max="max" :step="step" :large-step="(max - min) / 10" :name="name" :disabled="disabled"
      class="flex items-center gap-4 text-neutral-600 dark:text-neutral-400" @value-change="current = Number($event)">
      <slot name="start-icon" />
      <SliderTrack @pointerdown="onPointerDown" @pointermove="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerUp"
        class="relative flex-1 cursor-grab touch-pan-y [-webkit-tap-highlight-color:transparent] rounded-full select-none active:cursor-grabbing has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-[#3291FF]"
        :style="{ height: layout.areaH + 'px' }">
        <span v-if="!ready" aria-hidden="true" class="pointer-events-none absolute inset-0">
          <span class="absolute inset-x-0 top-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-[#c6c5c9] dark:bg-[#34353b]"
            :style="{ height: TRACK * layout.unit + 'px', backgroundColor: theme && glassTokens[theme].track }">
            <span class="absolute inset-y-0 left-0 rounded-full"
              :style="{ width: layout.fraction * 100 + '%', backgroundColor: color ?? glassTokens.light.accent }" />
          </span>
          <span class="absolute top-1/2 box-border max-w-full -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/10 bg-white shadow-sm"
            :style="fallbackThumb" />
        </span>
        <canvas ref="canvasRef" aria-hidden="true" class="pointer-events-none absolute"
          :style="{ left: -MARGIN.x * layout.unit + 'px', top: layout.areaH / 2 - MARGIN.top * layout.unit + 'px',
            width: layout.areaW + MARGIN.x * 2 * layout.unit + 'px', height: (MARGIN.top + MARGIN.bottom) * layout.unit + 'px' }" />
        <SliderThumb class="pointer-events-none size-px" />
      </SliderTrack>
      <slot name="end-icon" />
    </Slider>
  </Field>
</template>
