<script setup lang="ts">
// Liquid Glass UI, MIT. Canvas rendering and motion from upstream 476bd84.
import { Checkbox as CheckboxControl } from '@ui-sdk/vue/checkbox'
import { computed, useId } from 'vue'
import { roundRect, scaleOptics } from './upstream/controls/glass/draw'
import { PRESS, pressedLens, saturate, sliderOptics, stepSpring, type Spring } from './upstream/controls/glass/physics'
import { useGlassCanvas } from './upstream/controls/glass/useGlassCanvas'
import { glassTokens } from './upstream/controls/glass/tokens'
const boxSizes = { sm: 18, md: 22, lg: 28 }
// A 100-unit glass cap over a recessed box.
const BOX = 100
const MARGIN = { x: 40, top: 40, bottom: 120 }
// The cap overhangs the box and bends it at rest too, so the glass always reads as glass.
const CAP = 1.2
const REST_BEND = 0.55



const props = withDefaults(defineProps<{
  label?: string; description?: string; theme?: 'light' | 'dark'; color?: string; shape?: 'rounded' | 'circle';
  size?: 'sm' | 'md' | 'lg'; disabled?: boolean; required?: boolean; name?: string; swell?: number;
}>(), { label: '记住此设备', shape: 'rounded', size: 'md', swell: 1.18 })
const on = defineModel<boolean>({ required: true })
const id = useId()
const dimensions = computed(() => {
  const box = boxSizes[props.size]
  const unit = box / BOX
  return { box, unit, radius: props.shape === 'circle' ? BOX / 2 : 30,
    width: (BOX + MARGIN.x * 2) * unit, height: (BOX + MARGIN.top + MARGIN.bottom) * unit }
})
const sim = { fill: { x: on.value ? 1 : 0, v: 0 } as Spring, press: { x: 0, v: 0 } as Spring }
let pressed = false

function drawMark(ctx: CanvasRenderingContext2D, progress: number, cx: number, cy: number, b: number) {
      if (progress <= 0.02) return
      // The check stroke draws itself in as the fill arrives.
      const pts = [
        [-0.27, 0.02],
        [-0.08, 0.2],
        [0.29, -0.2],
      ].map(([px, py]) => [cx + px * b, cy + py * b])
      const l1 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1])
      const l2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1])
      ctx.save()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = b * 0.13
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.setLineDash([l1 + l2, l1 + l2])
      ctx.lineDashOffset = (l1 + l2) * (1 - progress)
      ctx.beginPath()
      ctx.moveTo(pts[0][0], pts[0][1])
      ctx.lineTo(pts[1][0], pts[1][1])
      ctx.lineTo(pts[2][0], pts[2][1])
      ctx.stroke()
      ctx.restore()
    }

const { canvasRef, ready, invalidate, canvasColor } = useGlassCanvas(() => {
  const { width, height, unit, radius } = dimensions.value
  const { swell } = props
  const rest = { w: BOX * CAP, h: BOX * CAP }
  const held = { w: rest.w * swell, h: rest.h * swell }
  const scaled = scaleOptics(sliderOptics, held.w / 120)
  const optics = { ...scaled, restRefraction: scaled.refraction * REST_BEND, cornerRadius: radius * CAP * swell }
  return {
    width, height, unit, cursorLight: true,
    step(dt, reduced) {
      const s = sim
      if (reduced) {
        s.fill = { x: on.value ? 1 : 0, v: 0 }
        s.press = { x: pressed ? 1 : 0, v: 0 }
        return false
      }
      const a = stepSpring(s.fill, on.value ? 1 : 0, 18, 1, dt)
      const b = stepSpring(s.press, pressed ? 1 : 0, PRESS.omega, PRESS.zeta, dt)
      return a || b
    },
    draw(begin, tokens) {
      const { box } = dimensions.value
      const s = sim
      const x = MARGIN.x * unit
      const y = MARGIN.top * unit
      const r = (radius / BOX) * box
      // Recessed box, accent fill, then the mark — all beneath the glass.
      const p = saturate(s.fill.x)
      const accent = canvasColor() ?? tokens.accent
      const bg = begin({ kind: 'checkbox', x, y, width: box, height: box, radius: r, base: tokens.well, accent, fill: p })
      if (bg) {
        roundRect(bg, x, y, box, box, r)
        bg.fillStyle = tokens.well
        bg.fill()
      }
      if (bg && p > 0) {
        bg.save()
        bg.globalAlpha = p
        roundRect(bg, x, y, box, box, r)
        bg.fillStyle = accent
        bg.fill()
        drawMark(bg, p, x + box / 2, y + box / 2, box)
        bg.restore()
      }
      const lens = pressedLens(s.press.x, rest, held, 0, optics)
      lens.radius = radius * (lens.hy / (BOX / 2))
      return { ...lens, x: MARGIN.x + BOX / 2, y: MARGIN.top + BOX / 2, stretchX: 1, stretchY: 1, shiftX: 0 }
    },
  }
}, () => props.color)
function press(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0 || event.defaultPrevented || props.disabled ||
      (event.currentTarget as HTMLElement).matches(':disabled, [aria-disabled=true]')) return
  pressed = true
  invalidate(event)
}
function release() {
  if (!pressed) return
  pressed = false
  invalidate()
}

</script>

<template>
  <div :data-theme="theme" class="inline-flex items-start gap-3">
    <CheckboxControl :id="id" :checked="on" :disabled="disabled" :required="required" :name="name"
      @checked-change="on = $event === true" @pointerdown="press" @pointerup="release"
      @pointerleave="release" @pointercancel="release"
      class="glass-native relative shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]"
      :style="{ width: dimensions.box + 'px', height: dimensions.box + 'px', borderRadius: dimensions.radius + '%' }">
      <span v-if="!ready" aria-hidden="true" class="pointer-events-none absolute inset-0 grid place-items-center rounded-[inherit] border"
        :class="on ? 'border-transparent' : 'border-black/45 dark:border-white/45'"
        :style="{ backgroundColor: on ? color ?? glassTokens.light.accent : undefined }">
        <svg v-if="on" class="text-white" viewBox="0 0 100 100" width="100%" height="100%" fill="none" stroke="currentColor"
          stroke-linejoin="round" stroke-linecap="round" stroke-width="13"><path d="M23 52 42 70 79 30" /></svg>
      </span>
      <canvas ref="canvasRef" width="0" height="0" aria-hidden="true" class="pointer-events-none absolute"
        :style="{ left: -MARGIN.x * dimensions.unit + 'px', top: -MARGIN.top * dimensions.unit + 'px',
          width: dimensions.width + 'px', height: dimensions.height + 'px' }" />
    </CheckboxControl>
    <label v-if="label" :for="id" :class="disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'" class="relative flex flex-col justify-center select-none" :style="{ minHeight: dimensions.box + 'px' }">
      <span class="text-[13px] leading-5 font-medium text-neutral-900 dark:text-white">{{ label }}</span>
      <span v-if="description" class="text-[12px] text-neutral-600 dark:text-neutral-400">{{ description }}</span>
    </label>
  </div>
</template>
