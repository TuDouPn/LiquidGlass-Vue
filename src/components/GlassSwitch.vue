<script setup lang="ts">
// Liquid Glass UI, MIT. Canvas rendering and motion from upstream 476bd84.
import { Switch as SwitchControl } from '@ui-sdk/vue/switch'
import { computed, useId, watch } from 'vue'
import { useFieldsetGuard } from './useFieldsetGuard'
import { drawTrack, scaleOptics } from './upstream/controls/glass/draw'
import { PRESS, pressedLens, saturate, sliderOptics, stepSpring, type Spring } from './upstream/controls/glass/physics'
import { useGlassCanvas } from './upstream/controls/glass/useGlassCanvas'
import { glassTokens } from './upstream/controls/glass/tokens'
// Design units: a 60-unit-tall track with a 51-unit frosted knob (iOS proportions).
const TRACK = { w: 137, h: 60 }
const KNOB = { w: 81, h: 51 }
const PAD = (TRACK.h - KNOB.h) / 2
const MARGIN = { x: 60, top: 50, bottom: 130 }
const heights = { sm: 22, md: 28, lg: 36 }
/** A flick: let go while the knob still moves at least `speed` px per ms (over the last `window` ms), and it goes the way it was flicked. */
const FLICK = { speed: 0.11, window: 80 }



const props = withDefaults(defineProps<{
  label?: string; description?: string; theme?: 'light' | 'dark'; color?: string;
  size?: 'sm' | 'md' | 'lg'; labelSide?: 'left' | 'right'; disabled?: boolean; name?: string;
  lensScale?: number; refraction?: number; knobBounce?: number;
}>(), { label: '通知', size: 'md', labelSide: 'right', lensScale: 1.55, refraction: 26, knobBounce: 0.3 })
const on = defineModel<boolean>({ required: true })
const id = useId()
const dimensions = computed(() => {
  const unit = heights[props.size] / TRACK.h
  return { unit, w: TRACK.w * unit, h: TRACK.h * unit }
})
const travel = TRACK.w - KNOB.w - PAD * 2
const sim = { pos: { x: on.value ? 1 : 0, v: 0 } as Spring, press: { x: 0, v: 0 } as Spring, pressed: false, dragPos: null as number | null }
let drag: { id: number; startX: number; startPos: number; moved: boolean; trail: { x: number; t: number }[] } | null = null
let suppressPointerClick = false
const fieldsets = useFieldsetGuard(cancelDrag)

const { canvasRef, ready, invalidate, canvasColor } = useGlassCanvas(() => {
  const { unit } = dimensions.value
  return {
    width: (TRACK.w + MARGIN.x * 2) * unit,
    height: (TRACK.h + MARGIN.top + MARGIN.bottom) * unit,
    unit,
    cursorLight: true,
    step(dt, reduced) {
      const s = sim
      const target = s.dragPos ?? (on.value ? 1 : 0)
      if (reduced) {
        s.pos = { x: target, v: 0 }
        s.press = { x: s.pressed ? 1 : 0, v: 0 }
        return false
      }
      // The knob swells into the clear lens while it crosses the track, then settles.
      const travelling = s.dragPos === null && Math.abs(s.pos.x - target) > 0.08
      const a = s.dragPos !== null ? stepSpring(s.pos, target, 40, 1, dt) : stepSpring(s.pos, target, 15, 1 - props.knobBounce, dt)
      const b = stepSpring(s.press, s.pressed || travelling ? 1 : 0, PRESS.omega, PRESS.zeta, dt)
      return a || b
    },
    draw(bg, tokens) {
      const { lensScale, refraction } = props
      const { unit, w, h } = dimensions.value
      const s = sim
      drawTrack(bg, {
        x: MARGIN.x * unit,
        y: (MARGIN.top + TRACK.h / 2) * unit,
        length: w,
        height: h,
        fillEnd: (MARGIN.x + TRACK.w) * unit,
        track: tokens.track,
        accent: canvasColor() ?? tokens.accent,
        fillOpacity: saturate(s.pos.x),
      })
      const k = (KNOB.h * lensScale) / 120
      const o = { ...scaleOptics(sliderOptics, k), refraction, cornerRadius: 999 }
      const lens = pressedLens(s.press.x, KNOB, { w: KNOB.w * lensScale, h: KNOB.h * lensScale }, 1, o)
      return {
        ...lens,
        x: MARGIN.x + PAD + KNOB.w / 2 + s.pos.x * travel,
        y: MARGIN.top + TRACK.h / 2,
        stretchX: 1,
        stretchY: 1,
        shiftX: 0,
        // The resting knob stays a white pill in both themes.
        frostCenter: '#ffffff',
        frostEdge: '#e9ebef',
      }
    },
  }
}, () => props.color)

  const localX = (e: PointerEvent) => e.clientX - (e.currentTarget as HTMLElement).getBoundingClientRect().left
  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || drag) return
    // A canceled press can still produce a click after the fieldset re-enables.
    suppressPointerClick = true
    const button = e.currentTarget as HTMLButtonElement
    if (props.disabled || !fieldsets.start(button)) return
    button.setPointerCapture(e.pointerId)
    sim.pressed = true
    drag = { id: e.pointerId, startX: localX(e), startPos: on.value ? 1 : 0, moved: false, trail: [{ x: localX(e), t: e.timeStamp }] }
    invalidate()
  }
  const onPointerMove = (e: PointerEvent) => {
    const d = drag
    if (!d || e.pointerId !== d.id) return
    d.trail.push({ x: localX(e), t: e.timeStamp })
    while (d.trail.length > 2 && e.timeStamp - d.trail[0].t > FLICK.window) d.trail.shift()
    const dx = localX(e) - d.startX
    if (!d.moved && Math.abs(dx) < 3) return
    d.moved = true
    sim.dragPos = saturate(d.startPos + dx / (travel * dimensions.value.unit))
    invalidate()
  }
  const onPointerUp = (e: PointerEvent) => {
    const d = drag
    if (!d || e.pointerId !== d.id) return
    if (e.type !== 'pointerup') return cancelDrag()
    fieldsets.stop()
    drag = null
    const s = sim
    s.pressed = false
    const first = d.trail[0]
    const span = e.timeStamp - first.t
    const speed = span > 0 && span <= FLICK.window * 2 ? (localX(e) - first.x) / span : 0
    const next = !d.moved ? !on.value : Math.abs(speed) >= FLICK.speed ? speed > 0 : (s.dragPos ?? 0) > 0.5
    s.dragPos = null
    on.value = next
    invalidate()
  }


function cancelDrag() {
  fieldsets.stop()
  drag = null
  sim.dragPos = null
  sim.pressed = false
  invalidate()
}

watch(() => props.disabled, disabled => {
  if (disabled && drag) cancelDrag()
}, { flush: 'sync' })

function onCheckedChange(next: boolean, details: { event?: Event; cancel: () => void }) {
  // A drag may end without a click. Space and click() have a click count of zero.
  const pairedClick = suppressPointerClick && details.event instanceof MouseEvent && details.event.detail > 0
  suppressPointerClick = false
  if (props.disabled || pairedClick) {
    details.cancel()
    return
  }
  on.value = next
}

</script>

<template>
  <div :data-theme="theme" class="inline-flex items-center" :class="[label ? 'gap-3' : '', labelSide === 'left' ? 'flex-row-reverse' : '']">
    <SwitchControl :id="id" :checked="on" :disabled="disabled" :name="name"
      @checked-change="onCheckedChange" @pointerdown="onPointerDown" @pointermove="onPointerMove"
      @pointerup="onPointerUp" @pointercancel="onPointerUp" @lostpointercapture="onPointerUp"
      class="glass-native relative shrink-0 cursor-pointer touch-none rounded-full disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]"
      :style="{ width: dimensions.w + 'px', height: dimensions.h + 'px' }">
      <span v-if="!ready" class="pointer-events-none absolute inset-0 rounded-full bg-[#c6c5c9] dark:bg-[#34353b]" aria-hidden="true"
        :style="{ backgroundColor: on ? color ?? glassTokens.light.accent : theme && glassTokens[theme].track }">
        <span class="absolute box-border rounded-full border border-black/10 bg-white shadow-sm motion-safe:transition-transform"
          :style="{ left: PAD * dimensions.unit + 'px', top: PAD * dimensions.unit + 'px',
            width: KNOB.w * dimensions.unit + 'px', height: KNOB.h * dimensions.unit + 'px',
            transform: `translateX(${on ? travel * dimensions.unit : 0}px)` }" />
      </span>
      <canvas ref="canvasRef" width="0" height="0" aria-hidden="true" class="pointer-events-none absolute"
        :style="{ left: -MARGIN.x * dimensions.unit + 'px', top: -MARGIN.top * dimensions.unit + 'px',
          width: (TRACK.w + MARGIN.x * 2) * dimensions.unit + 'px',
          height: (TRACK.h + MARGIN.top + MARGIN.bottom) * dimensions.unit + 'px' }" />
    </SwitchControl>
    <label v-if="label" :for="id" @click="suppressPointerClick = false"
      :class="disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'" class="relative flex flex-col select-none">
      <span class="text-[13px] font-medium text-neutral-900 dark:text-white">{{ label }}</span>
      <span v-if="description" class="text-[12px] text-neutral-600 dark:text-neutral-400">{{ description }}</span>
    </label>
  </div>
</template>
