<script setup lang="ts">
import { computed, shallowRef, useId, watch } from 'vue'
import GlassLayer from './upstream/GlassLayer.vue'
import { arc, paintProgress } from './progress-liquid'
import { clamp, getGlassEngine, stepSpring } from './upstream/engine'
import type { GlassOptics } from './upstream/layer'

export interface GlassProgressProps {
  label?: string
  /** Strength of the current along the fill, from 0 (still) to 2. */
  liquidIntensity?: number
  /** Opacity of the liquid color, from 0 (clear) to 1 (solid). */
  tint?: number
  /** Background refraction through the track and moving liquid, from 0 to 4. */
  refraction?: number
  /** Omit or pass null while the amount of work is unknown. */
  value?: number | null
  max?: number
  size?: 'sm' | 'md' | 'lg'
  shape?: 'linear' | 'semicircle'
  color?: string
  showValue?: boolean
}

const props = withDefaults(defineProps<GlassProgressProps>(), {
  max: 100, size: 'md', shape: 'linear', color: '#2085ff', showValue: true, liquidIntensity: 1, tint: .54, refraction: 3.2,
})
const curved = computed(() => props.shape === 'semicircle')
const thickness = computed(() => ({ sm: 10, md: 18, lg: 26 })[props.size])
const clipId = 'progress-arc-' + useId()
const arcPath = (radius: number, reverse = false) => {
  const { center } = arc
  return `A ${radius} ${radius} 0 0 ${reverse ? 0 : 1} ${center + (reverse ? -radius : radius)} ${center}`
}
const trackPath = `M ${arc.center - arc.radius} ${arc.center} ${arcPath(arc.radius)}`
const arcOutline = computed(() => {
  const half = thickness.value / 2
  const outer = arc.radius + half
  const cap = `a ${half} ${half} 0 0 1 ${-2 * half} 0`
  return `M ${arc.center - outer} ${arc.center} ${arcPath(outer)} ${cap} ${arcPath(arc.radius - half, true)} ${cap} Z`
})
const intensity = computed(() => Number.isFinite(props.liquidIntensity) ? clamp(props.liquidIntensity, 0, 2) : 1)
const tint = computed(() => Number.isFinite(props.tint) ? clamp(props.tint) : .54)
const refraction = computed(() => Number.isFinite(props.refraction) ? clamp(props.refraction, 0, 4) : 3.2)
const bend = computed(() => refraction.value / 3.2)
const optics = computed<GlassOptics>(() => ({
  bendMode: 'bezel', bendDepth: curved.value ? (arc.center - arc.radius + thickness.value / 2) / arc.center : 1,
  refraction: refraction.value, zoom: 1 + .055 * bend.value, dispersion: .32,
  clearBlur: 0, clearBlurEdge: .25, saturation: 1.25,
  rimShine: .95, cursorLight: false, shadow: 0,
}))
const amount = computed(() => {
  const { value, max } = props
  if (value == null || !Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return null
  const current = Math.min(max, Math.max(0, value))
  const percent = current / max * 100
  // A nearly complete task should never announce completion early.
  return { current, percent, display: current === max ? 100 : Math.min(99, Math.round(percent)) }
})

const canvasRef = shallowRef<HTMLCanvasElement>()
watch(canvasRef, (canvas, _, cleanup) => {
  const host = canvas?.parentElement
  const ctx = canvas?.getContext('2d')
  if (!canvas || !host || !ctx) return

  const engine = getGlassEngine()
  const glass = host.parentElement?.querySelector<HTMLCanvasElement>('[data-glass-host] > canvas')
  let rtl = false
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const fraction = () => (amount.value?.percent ?? 0) / 100
  const fill = { x: fraction(), v: 0 }
  const current = { x: 0, v: 0 }
  let phase = 0
  let width = 0
  let height = 0
  let color = ''
  let visible = false
  let stop: (() => void) | undefined

  const advance = (dt: number) => {
    const target = fraction()
    let moving = false
    if (reduced.matches || !visible || target === 0) {
      fill.x = target
      fill.v = current.x = current.v = 0
    } else {
      // Keep position monotonic. Water retains momentum after the amount settles.
      if ((target - fill.x) * fill.v < 0) fill.v = 0
      const travel = stepSpring(fill, target, { omega: 22, zeta: 1 }, dt)
      const speed = Math.sqrt(clamp(fill.v * 7))
      const flowing = stepSpring(current, speed * intensity.value, { omega: 11, zeta: .84 }, dt)
      phase += dt * (3.6 + speed * 4.4)
      moving = travel || flowing
    }
    if (visible && width && height) {
      const backdrop = current.x > 0 && bend.value > 0 && glass?.parentElement?.hasAttribute('data-glass-ready') ? glass : undefined
      paintProgress(ctx, width, height, fill.x, current.x, phase, {
        color, tint: tint.value, bend: bend.value, glass: backdrop, rtl, curved: curved.value,
      })
      if (!host.hasAttribute('data-ready')) host.dataset.ready = ''
    }
    if (!moving) stop = undefined
    return moving
  }

  const wake = () => {
    if (stop || !visible) return
    if (engine) {
      stop = engine.drive(advance)
      return
    }
    // The same liquid surface still works without a WebGL context.
    let last = performance.now()
    let frame = requestAnimationFrame(tick)
    function tick(now: number) {
      if (advance(clamp((now - last) / 1000, 0, 1 / 30))) frame = requestAnimationFrame(tick)
      last = now
    }
    stop = () => cancelAnimationFrame(frame)
  }

  const measure = () => {
    width = curved.value ? arc.center * 2 : host.clientWidth
    height = curved.value ? thickness.value : host.clientHeight
    const style = getComputedStyle(host)
    color = style.color
    rtl = style.direction === 'rtl'
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(host.clientWidth * dpr)
    canvas.height = Math.round(host.clientHeight * (curved.value ? 1 : 2) * dpr)
    if (curved.value) ctx.setTransform(canvas.width / width, 0, 0, canvas.height / arc.height, 0, 0)
    else ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    wake()
  }
  const resize = new ResizeObserver(measure)
  resize.observe(host)
  const visibility = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting
    if (!visible) {
      stop?.()
      advance(0)
    } else {
      measure()
    }
  })
  visibility.observe(host)
  reduced.addEventListener('change', wake)
  const stopMeasure = watch([() => props.color, thickness], measure, { flush: 'post' })
  const stopValue = watch([fraction, intensity, tint, bend], () => {
    if (visible) wake()
    else advance(0)
  })
  cleanup(() => {
    stop?.()
    stopMeasure()
    stopValue()
    reduced.removeEventListener('change', wake)
    resize.disconnect()
    visibility.disconnect()
  })
}, { flush: 'post' })
</script>

<template>
  <div class="glass-progress" role="progressbar" :aria-label="label || 'Progress'"
    aria-valuemin="0" :aria-valuemax="amount ? max : undefined" :aria-valuenow="amount?.current"
    :style="{ '--progress-height': { sm: '8px', md: '14px', lg: '22px' }[size], '--progress-color': color, '--progress-tint': tint * 100 + '%' }">
    <div v-if="label || (!curved && showValue && amount)" class="progress-caption" aria-hidden="true">
      <span v-if="label">{{ label }}</span>
      <span v-if="!curved && showValue && amount" class="progress-percent">{{ amount.display }}%</span>
    </div>
    <div v-if="curved" class="progress-arc" aria-hidden="true">
      <div class="arc-glass" data-glass-host="" :style="{ clipPath: 'url(#' + clipId + ')' }">
        <GlassLayer :swell="false" :pull="false" :tint=".04" :blur="0" :optics="optics" />
      </div>
      <div class="arc-channel">
        <svg viewBox="0 0 240 138" fill="none" stroke-linecap="round">
          <defs>
            <clipPath :id="clipId" clipPathUnits="objectBoundingBox">
              <path :d="arcOutline" :transform="'scale(' + 1 / (arc.center * 2) + ')'" />
            </clipPath>
          </defs>
          <path :d="arcOutline" fill="#65759026" stroke="#ffffffaa" stroke-width="1.5" />
          <path v-if="!amount || amount.current > 0" :d="trackPath" pathLength="100"
            :stroke-width="thickness - 4" class="arc-fill" :class="{ 'arc-pulse': !amount }"
            :stroke-dasharray="amount ? amount.percent + ' 100' : '32 100'" />
        </svg>
        <canvas v-if="amount" ref="canvasRef" />
      </div>
      <span v-if="showValue && amount" class="arc-percent">{{ amount.display }}%</span>
    </div>
    <div v-else class="progress-track" data-glass-host="" aria-hidden="true">
      <GlassLayer :swell="false" :pull="false" :tint=".04" :blur="0" :optics="optics" />
      <div v-if="amount" class="progress-channel determinate">
        <div class="progress-fill" :style="{ width: amount.percent + '%' }" />
        <canvas ref="canvasRef" />
      </div>
      <div v-else class="progress-channel">
        <div class="progress-fill progress-pulse" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.glass-progress { width: 100%; min-width: 0; }
.progress-caption {
  display: flex;
  justify-content: space-between;
  gap: 1em;
  margin-bottom: .6em;
  font-size: 0.875rem;
  line-height: 1.4;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.progress-percent { flex: none; margin-inline-start: auto; }
.progress-arc {
  position: relative;
  overflow: clip;
  width: min(100%, 240px);
  aspect-ratio: 240 / 138;
  container-type: inline-size;
  margin-inline: auto;
  pointer-events: none;
}
.arc-glass {
  position: absolute;
  inset: 0 0 auto;
  aspect-ratio: 1;
  border-radius: 50%;
  backdrop-filter: blur(.6px) saturate(125%);
}
.arc-channel, .arc-channel svg, .arc-channel canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  color: var(--progress-color);
}
.arc-channel:dir(rtl) { transform: scaleX(-1); }
.arc-fill {
  stroke: color-mix(in srgb, currentColor var(--progress-tint), transparent);
}
.arc-channel[data-ready] .arc-fill:not(.arc-pulse) { display: none; }
.arc-pulse { animation: glass-arc-flow 1.8s ease-in-out infinite alternate; }
@keyframes glass-arc-flow {
  to { stroke-dashoffset: -68; }
}
.arc-percent {
  position: absolute;
  inset: auto 0 7%;
  text-align: center;
  font-size: 16cqi;
  line-height: 1.1;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: -.04em;
}
.progress-track {
  position: relative;
  isolation: isolate;
  height: var(--progress-height);
  border-radius: 999px;
  background: rgb(255 255 255 / 14%);
  backdrop-filter: blur(.6px) saturate(125%);
  pointer-events: none;
}
.progress-channel {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: inherit;
  color: var(--progress-color);
  background: rgb(102 118 144 / 9%);
  box-shadow: inset 0 1px 2px #13244733, inset 0 -1px 1px #ffffff99;
}
.progress-channel:dir(rtl) { transform: scaleX(-1); }
.progress-channel.determinate { overflow: visible; }
.progress-channel canvas { position: absolute; inset: -50% 0 auto; width: 100%; height: 200%; max-width: none; }
.progress-channel[data-ready] .progress-fill { display: none; }
.progress-fill {
  position: absolute;
  inset: min(2px, calc(var(--progress-height) * .1)) auto min(2px, calc(var(--progress-height) * .1)) 0;
  border-radius: inherit;
  background:
    linear-gradient(to left, #ffffff99, transparent calc(var(--progress-height) * .65)),
    linear-gradient(#fff6, transparent 35%, #00226314 70%, #fff5),
    color-mix(in srgb, currentColor var(--progress-tint), transparent);
  box-shadow: inset 0 0 0 1px #ffffff50;
  transition: width 280ms ease-out;
}
.progress-pulse {
  width: 40%;
  animation: glass-progress-flow 1.8s ease-in-out infinite alternate;
}
@keyframes glass-progress-flow {
  0% { transform: translateX(-14%) scaleX(.72); }
  50% { transform: translateX(75%) scaleX(1.35); }
  100% { transform: translateX(164%) scaleX(.72); }
}
@media (prefers-reduced-motion: reduce) {
  .arc-pulse { animation: none; stroke-dasharray: 2 10; stroke-linecap: butt; }
  .progress-fill { transition: none; }
  .progress-pulse { animation: none; width: 100%; background: repeating-linear-gradient(120deg, currentColor 0 6px, transparent 6px 12px); }
}
@media (forced-colors: active) {
  .arc-channel canvas { display: none; }
  .arc-channel[data-ready] .arc-fill:not(.arc-pulse), .arc-fill { display: inline; forced-color-adjust: none; stroke: Highlight; }
  .progress-channel { outline: 1px solid CanvasText; }
  .progress-channel canvas { display: none; }
  .progress-channel[data-ready] .progress-fill, .progress-fill { display: block; forced-color-adjust: none; color: Highlight; background-color: Highlight; }
}
</style>
