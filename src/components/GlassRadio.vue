<script setup lang="ts">
// Liquid Glass radio. Same rendering path as GlassCheckbox: a canvas control on the
// shared WebGL2 runtime, with the semantics left to the radio primitive.
import { Radio } from '@ui-sdk/vue/radio'
import { computed, inject, useId, watch } from 'vue'
import { roundRect, scaleOptics } from './upstream/controls/glass/draw'
import { PRESS, pressedLens, saturate, sliderOptics, stepSpring, type Spring } from './upstream/controls/glass/physics'
import { useGlassCanvas } from './upstream/controls/glass/useGlassCanvas'
import { BOX, CAP, EDGE_START, FALLBACK_ACCENT, MARGIN, REST_BEND, boxSizes, fillTones, glassRadioKey, type GlassRadioSize } from './radio-context'

const props = withDefaults(defineProps<{
  value: string
  label?: string
  description?: string
  disabled?: boolean
  size?: GlassRadioSize
  theme?: 'light' | 'dark'
  color?: string
  swell?: number
}>(), {})

const group = inject(glassRadioKey, null)
const id = useId()
const on = computed(() => (group ? group.model.value === props.value : false))
const size = computed(() => props.size ?? group?.size.value ?? 'md')
const theme = computed(() => props.theme ?? group?.theme.value)
const color = computed(() => props.color ?? group?.color.value)
const swell = computed(() => props.swell ?? group?.swell.value ?? 1.18)
const disabled = computed(() => props.disabled || (group?.disabled.value ?? false))

const dimensions = computed(() => {
  const box = boxSizes[size.value]
  const unit = box / BOX
  const radius = BOX / 2
  return {
    box, unit, radius,
    width: (BOX + MARGIN.x * 2) * unit,
    height: (BOX + MARGIN.top + MARGIN.bottom) * unit,
  }
})

const sim = {
  fill: { x: on.value ? 1 : 0, v: 0 } as Spring,
  dot: { x: on.value ? 1 : 0, v: 0 } as Spring,
  press: { x: 0, v: 0 } as Spring,
}
let pressed = false

const optics = computed(() => {
  const scaled = scaleOptics(sliderOptics, (BOX * CAP * swell.value) / 120)
  return { ...scaled, restRefraction: scaled.refraction * REST_BEND, cornerRadius: dimensions.value.radius * CAP * swell.value }
})
// The ring is constant across the press and selection springs.
let ring: { box: number; color: string | undefined; accent: string; deep: string; gradient: CanvasGradient } | undefined
const { canvasRef, ready, invalidate } = useGlassCanvas(() => {
  const { width, height, unit } = dimensions.value
  return {
    width, height, unit, cursorLight: true,
    step(dt, reduced) {
      const s = sim
      const target = on.value ? 1 : 0
      if (reduced) {
        s.fill = { x: target, v: 0 }
        s.dot = { x: target, v: 0 }
        s.press = { x: pressed ? 1 : 0, v: 0 }
        return false
      }
      const a = stepSpring(s.fill, target, 18, 1, dt)
      // The dot pops in a little past its size, so the choice lands with weight.
      const b = stepSpring(s.dot, target, 24, 0.55, dt)
      const c = stepSpring(s.press, pressed ? 1 : 0, PRESS.omega, PRESS.zeta, dt)
      return a || b || c
    },
    draw(begin, tokens) {
      // The custom ring can depend on computed CSS, and the dot has its own spring.
      const bg = begin()!
      const { box, radius, unit } = dimensions.value
      const s = sim
      const x = MARGIN.x * unit
      const y = MARGIN.top * unit
      const r = (radius / BOX) * box
      // Recessed ring, accent fill, then the dot — all beneath the glass.
      roundRect(bg, x, y, box, box, r)
      bg.fillStyle = tokens.well
      bg.fill()
      const p = saturate(s.fill.x)
      if (p < 1) {
        // The empty ring fades as the fill arrives.
        const lw = box * 0.075
        bg.save()
        bg.globalAlpha = 1 - p
        bg.lineWidth = lw
        bg.strokeStyle = tokens.track
        roundRect(bg, x + lw / 2, y + lw / 2, box - lw, box - lw, r - lw / 2)
        bg.stroke()
        bg.restore()
      }
      if (p > 0) {
        bg.save()
        bg.globalAlpha = p
        roundRect(bg, x, y, box, box, r)
        // The outer band of the fill deepens, so the rim of the glass cap keeps its contrast.
        // Resolve CSS variables on the mounted canvas. The shared drawing layer
        // is detached, and passing var() to addColorStop would abort the frame.
        let custom = color.value
        if (custom && !/^#[\da-f]{3}([\da-f]{3})?$/i.test(custom)) {
          bg.fillStyle = FALLBACK_ACCENT
          if (canvasRef.value) bg.fillStyle = getComputedStyle(canvasRef.value).color
          custom = bg.fillStyle
        }
        const cx = x + box / 2
        const cy = y + box / 2
        if (!ring || ring.box !== box || ring.accent !== tokens.accent || ring.deep !== tokens.accentDeep || ring.color !== custom) {
          const tones = fillTones(tokens.accent, tokens.accentDeep, custom)
          const gradient = bg.createRadialGradient(cx, cy, box / 2 * EDGE_START, cx, cy, box / 2)
          gradient.addColorStop(0, tones.center)
          gradient.addColorStop(1, tones.rim)
          ring = { box, color: custom, accent: tokens.accent, deep: tokens.accentDeep, gradient }
        }
        bg.fillStyle = ring.gradient
        bg.fill()
        const d = Math.max(0, s.dot.x)
        bg.beginPath()
        bg.arc(cx, cy, box * 0.235 * d, 0, Math.PI * 2)
        bg.fillStyle = '#ffffff'
        bg.fill()
        bg.restore()
      }
      const lens = pressedLens(s.press.x, { w: BOX * CAP, h: BOX * CAP }, { w: BOX * CAP * swell.value, h: BOX * CAP * swell.value }, 0, optics.value)
      lens.radius = radius * (lens.hy / (BOX / 2))
      return { ...lens, x: MARGIN.x + BOX / 2, y: MARGIN.top + BOX / 2, stretchX: 1, stretchY: 1, shiftX: 0 }
    },
  }
})

function press(value: boolean) {
  pressed = value
  invalidate()
}
watch([on, color, swell], () => invalidate())
</script>

<template>
  <div :data-theme="theme" class="inline-flex items-start gap-3">
    <Radio :id="id" :value="value" :disabled="disabled"
      @pointerdown="press(true)" @pointerup="press(false)"
      @pointerleave="press(false)" @pointercancel="press(false)"
      class="glass-native relative shrink-0 cursor-pointer rounded-full disabled:cursor-not-allowed disabled:opacity-40 data-disabled:cursor-not-allowed data-disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]"
      :style="{ width: dimensions.box + 'px', height: dimensions.box + 'px', color: FALLBACK_ACCENT }">
      <span v-if="!ready" aria-hidden="true" class="absolute inset-0 grid place-items-center rounded-full border-2"
        :class="on ? 'border-transparent' : 'border-neutral-400'"
        :style="on ? { color, backgroundColor: 'currentColor' } : undefined">
        <span v-if="on" class="h-[47%] w-[47%] rounded-full bg-white" />
      </span>
      <canvas ref="canvasRef" width="0" height="0" aria-hidden="true" class="pointer-events-none absolute"
        :style="{ color, left: -MARGIN.x * dimensions.unit + 'px', top: -MARGIN.top * dimensions.unit + 'px',
          width: dimensions.width + 'px', height: dimensions.height + 'px' }" />
    </Radio>
    <label v-if="label" :for="id" class="relative flex flex-col justify-center select-none"
      :class="disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'" :style="{ minHeight: dimensions.box + 'px' }">
      <span class="text-[13px] leading-5 font-medium text-neutral-900 dark:text-white">{{ label }}</span>
      <span v-if="description" class="text-[12px] text-neutral-600 dark:text-neutral-400">{{ description }}</span>
    </label>
  </div>
</template>
