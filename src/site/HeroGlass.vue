<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { heroCovered } from './brand-intro'
import { getGlassEngine, type GlassView } from '../components'
import type { Rgb } from '../components/upstream/engine'

const field = ref<HTMLCanvasElement>()
const stage = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const ready = ref(false)
// The hero has its own pixel budget. The interactive controls keep their normal resolution.
const maxResolution = 0.7
const maxLensPixels = 900_000
const turn = Math.PI * 2
const frameInterval = 1000 / 20
const curtains = [
  { x: 0.37, y: 0.53, width: 0.28, height: 0.40, angle: 0.36, color: '109, 197, 209', opacity: 0.32 },
  { x: 0.52, y: 0.42, width: 0.30, height: 0.39, angle: 0.30, color: '115, 160, 232', opacity: 0.38 },
  { x: 0.65, y: 0.50, width: 0.23, height: 0.32, angle: 0.31, color: '158, 147, 224', opacity: 0.22 },
]
let dispose: (() => void) | undefined

onMounted(() => {
  const backdrop = field.value
  const host = stage.value
  const output = canvas.value
  const ctx = output?.getContext('2d')
  const aurora = backdrop?.getContext('2d')
  const engine = getGlassEngine()
  if (!backdrop || !host || !output || !ctx || !aurora) return

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)')
  let resolution = maxResolution
  let phase = 0
  let clock = 0
  let timer = 0
  let gpuAvailable = !!engine
  let revision = 0
  let textureKey = ''
  let width = 0
  let height = 0
  let page = '#f8f8f9'
  let surface: Rgb = [1, 1, 1]
  let tint: Rgb = [1, 1, 1]
  let dark = false

  const drawAurora = () => {
    // The stationary light is reused as the lens texture while the surface moves across it.
    const { width, height } = backdrop
    aurora.setTransform(width, 0, 0, height, 0, 0)
    aurora.clearRect(0, 0, 1, 1)
    for (const curtain of curtains) {
      const lit = curtain.opacity * (dark ? 0.55 : 1)
      aurora.save()
      aurora.translate(curtain.x, curtain.y)
      aurora.rotate(curtain.angle)
      aurora.scale(curtain.width, curtain.height)
      const glow = aurora.createRadialGradient(0, 0, 0, 0, 0, 1)
      glow.addColorStop(0, `rgba(${curtain.color}, ${lit})`)
      glow.addColorStop(0.38, `rgba(${curtain.color}, ${lit * 0.66})`)
      glow.addColorStop(0.71, `rgba(${curtain.color}, ${lit * 0.24})`)
      glow.addColorStop(1, `rgba(${curtain.color}, 0)`)
      aurora.fillStyle = glow
      aurora.fillRect(-1, -1, 2, 2)
      aurora.restore()
    }
    revision++
  }

  const paint = (back: CanvasRenderingContext2D) => {
    const key = `${revision}:${back.canvas.width}:${back.canvas.height}`
    if (key === textureKey) return false
    textureKey = key
    back.fillStyle = page
    back.fillRect(0, 0, width, height)
    const scene = backdrop.getBoundingClientRect()
    const box = host.getBoundingClientRect()
    back.drawImage(
      backdrop,
      (scene.left - box.left) * resolution,
      (scene.top - box.top) * resolution,
      scene.width * resolution,
      scene.height * resolution,
    )
  }

  const view: GlassView = {
    canvas: output,
    ctx,
    visible: false,
    dirty: true,
    step: () => false,
    lens(refresh) {
      if (refresh) {
        width = host.clientWidth * resolution
        height = host.clientHeight * resolution
        const [r, g, b] = engine?.resolveColor(page) ?? [1, 1, 1]
        surface = [r, g, b]
        tint = dark ? [0.18, 0.27, 0.44] : [0.87, 0.94, 1]
      }
      const cx = width * (0.43 + 0.03 * Math.sin(phase))
      const cy = height * (0.49 + 0.015 * Math.cos(phase))
      const hx = width * (0.28 + 0.026 * Math.sin(phase + 1))
      const hy = height * (0.31 + 0.012 * Math.cos(phase * 2))
      const box = host.getBoundingClientRect()
      return {
        left: 0, top: 0, width, height,
        unit: Math.max(1, height / 310),
        cx, cy, hx, hy, radius: Math.min(hx, hy), bodyX: 0,
        blob: {
          x: width * (0.22 + 0.025 * Math.sin(phase + 2)),
          y: -height * (0.13 + 0.034 * Math.cos(phase + 1)),
          hx: width * 0.17, hy: height * 0.22,
          r: Math.min(width * 0.17, height * 0.22),
          k: height * 0.21,
        },
        droplets: [{
          x: -width * 0.19, y: height * (0.15 + 0.032 * Math.sin(phase - 1)),
          r: height * 0.13, k: height * 0.16,
        }],
        bevel: 36, shadow: dark ? 0.19 : 0.085, shadowSoftness: 18, shadowOffset: 8,
        strength: 0.95, color: tint, surface, edgeClear: 0,
        border: dark ? [0.71, 0.83, 1] : [1, 1, 1],
        borderAlpha: dark ? 0.48 : 0.8,
        refraction: {
          paint, refract: 60, magnify: 0.14, dispersion: 0.33,
          blurCenter: 0.2, blurEdge: 1.3, frost: dark ? 0.12 : 0.07,
        },
        tune: {
          rim: 1.65, rimWidth: 0.8, inner: 0.46, reflection: 1.12, caustic: 0.62,
          iridescence: { intensity: 0.27 + 0.08 * Math.cos(phase * 2), angle: -1.96 + 0.88 * Math.sin(phase + 0.55) },
        },
        cursorLight: finePointer.matches, pointerLight: false,
        screenX: box.left + cx / resolution,
        screenY: box.top + cy / resolution,
        scale: 1 / resolution,
      }
    },
    drawn: () => { ready.value = true },
    lost: () => {
      gpuAvailable = false
      ready.value = false
      syncAnimation()
    },
  }

  const advance = () => {
    const now = performance.now()
    const delta = Math.min(0.12, (now - clock) / 1000)
    clock = now
    // Hold the scene still while the page sweep takes its picture.
    if (document.documentElement.hasAttribute('data-sweep') || document.querySelector('[data-glass-gather]')) return
    phase = (phase + delta * turn / 17) % turn
    view.repaint = true
    engine?.wake()
  }

  function syncAnimation() {
    if (!output) return
    if (gpuAvailable && view.visible && !heroCovered.value && !document.hidden && finePointer.matches && !reducedMotion.matches) {
      if (timer) return
      output.toggleAttribute('data-sweep-live', true)
      clock = performance.now()
      timer = window.setInterval(advance, frameInterval)
    } else {
      output.removeAttribute('data-sweep-live')
      window.clearInterval(timer)
      timer = 0
    }
  }

  const invalidate = () => {
    page = getComputedStyle(document.documentElement).getPropertyValue('--page').trim()
    dark = document.documentElement.classList.contains('dark')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const stagePixels = Math.max(1, host.clientWidth * host.clientHeight) * dpr ** 2
    resolution = Math.min(maxResolution, Math.sqrt(maxLensPixels / stagePixels))
    output.style.transform = `scale(${1 / resolution})`
    const fieldWidth = backdrop.clientWidth
    const fieldHeight = backdrop.clientHeight
    const scale = Math.min(1, 680 / Math.max(1, fieldWidth), 440 / Math.max(1, fieldHeight))
    const rasterWidth = Math.max(1, Math.round(fieldWidth * scale))
    const rasterHeight = Math.max(1, Math.round(fieldHeight * scale))
    if (backdrop.width !== rasterWidth) backdrop.width = rasterWidth
    if (backdrop.height !== rasterHeight) backdrop.height = rasterHeight
    drawAurora()
    view.dirty = true
    if (gpuAvailable) engine?.wake()
  }
  const visibility = new IntersectionObserver(entries => {
    view.visible = entries[entries.length - 1].isIntersecting
    if (view.visible) invalidate()
    syncAnimation()
  })
  visibility.observe(host)
  const resize = new ResizeObserver(invalidate)
  resize.observe(host)
  resize.observe(backdrop)
  const theme = new MutationObserver(invalidate)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  document.addEventListener('visibilitychange', syncAnimation)
  watch(heroCovered, syncAnimation)
  reducedMotion.addEventListener('change', syncAnimation)
  finePointer.addEventListener('change', syncAnimation)
  engine?.add(view)

  dispose = () => {
    window.clearInterval(timer)
    visibility.disconnect()
    resize.disconnect()
    theme.disconnect()
    document.removeEventListener('visibilitychange', syncAnimation)
    reducedMotion.removeEventListener('change', syncAnimation)
    finePointer.removeEventListener('change', syncAnimation)
    engine?.remove(view)
  }
})

onUnmounted(() => dispose?.())
</script>

<template>
  <div class="hero-glass" aria-hidden="true">
    <canvas ref="field" class="hero-glass-field" width="0" height="0" />
    <div ref="stage" class="hero-glass-stage">
      <div v-if="!ready" class="hero-glass-fallback" />
      <canvas ref="canvas" class="hero-glass-canvas" />
    </div>
  </div>
</template>

<style scoped>
.hero-glass {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.hero-glass-field {
  --sky: rgb(115 160 232 / 0.38);
  --violet: rgb(158 147 224 / 0.22);
  --teal: rgb(109 197 209 / 0.32);
  position: absolute;
  inset: 50% auto auto 50%;
  width: min(1280px, 100%);
  height: min(820px, 100%);
  transform: translate(-50%, -50%);
}

.hero-glass-field[width='0'] {
  background-image:
    radial-gradient(ellipse 23% 32% at 65% 50%, var(--violet), transparent 100%),
    radial-gradient(ellipse 30% 39% at 52% 42%, var(--sky), transparent 100%),
    radial-gradient(ellipse 28% 40% at 37% 53%, var(--teal), transparent 100%);
}

.dark .hero-glass-field {
  --sky: rgb(115 160 232 / 0.21);
  --violet: rgb(158 147 224 / 0.12);
  --teal: rgb(109 197 209 / 0.18);
}

.hero-glass-stage {
  position: absolute;
  left: 50%;
  top: 50%;
  width: min(1150px, max(100%, 590px));
  height: min(650px, 112%);
  transform: translate(-50%, -50%);
}

@media (max-width: 700px) {
  .hero-glass-stage {
    width: calc(100% + 100px);
    height: 110%;
  }
}

.hero-glass-canvas {
  position: absolute;
  width: 0;
  height: 0;
  transform-origin: top left;
}

.hero-glass-fallback {
  position: absolute;
  inset: 25% 17% 18% 13%;
  border: 1px solid rgb(255 255 255 / 0.55);
  border-inline-start-color: rgb(123 197 224 / 0.54);
  border-block-end-color: rgb(166 162 225 / 0.4);
  border-radius: 40% 57% 46% 56% / 54% 49% 55% 44%;
  background: linear-gradient(145deg, rgb(255 255 255 / 0.42), transparent 61%, rgb(143 180 241 / 0.25));
  box-shadow: 0 22px 50px rgb(47 82 132 / 0.12), inset 0 3px 16px rgb(255 255 255 / 0.55);
  transform: rotate(-11deg);
}

.dark .hero-glass-fallback {
  border-color: rgb(179 206 255 / 0.36);
  border-inline-start-color: rgb(123 197 224 / 0.42);
  border-block-end-color: rgb(166 162 225 / 0.34);
  background: linear-gradient(145deg, rgb(153 190 255 / 0.23), transparent 58%, rgb(86 133 220 / 0.2));
  box-shadow: 0 22px 50px rgb(0 0 0 / 0.24), inset 0 3px 16px rgb(133 177 255 / 0.29);
}
</style>
