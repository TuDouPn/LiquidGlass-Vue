<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { getGlassEngine, type GlassView, type Rgb } from '../components/upstream/engine'

const field = ref<HTMLCanvasElement>()
const stage = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const ready = ref(false)
// The background can use a softer raster than the controls above it.
const resolution = 0.7
const turn = Math.PI * 2
const frameInterval = 1000 / 24
const auroraInterval = 80
const curtains = [
  { x: 0.35, y: 0.03, width: 0.13, height: 0.87, angle: 0.29, color: '115, 129, 247', opacity: 0.51 },
  { x: 0.53, y: 0.14, width: 0.13, height: 0.85, angle: 0.29, color: '107, 224, 222', opacity: 0.51 },
  { x: 0.66, y: 0.04, width: 0.12, height: 1.14, angle: 0.26, color: '91, 148, 255', opacity: 0.68 },
  { x: 0.77, y: 0.08, width: 0.15, height: 0.97, angle: 0.32, color: '183, 150, 248', opacity: 0.55 },
  { x: 0.94, y: 0.09, width: 0.11, height: 0.86, angle: 0.27, color: '255, 210, 139', opacity: 0.49 },
  { x: 1.06, y: 0.06, width: 0.16, height: 0.99, angle: 0.33, color: '121, 188, 254', opacity: 0.55 },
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
  let phase = 0
  let clock = 0
  let lastAurora = 0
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

  const drawAurora = (now: number) => {
    lastAurora = now
    // The soft light needs fewer pixels than the glass edge. This canvas is also the lens texture.
    const { width, height } = backdrop
    aurora.setTransform(width, 0, 0, height, 0, 0)
    aurora.clearRect(0, 0, 1, 1)
    for (const [index, curtain] of curtains.entries()) {
      const sway = phase + index * 0.68
      const lit = curtain.opacity * (dark ? 0.55 : 1)
      aurora.save()
      aurora.translate(curtain.x + 0.071 * Math.sin(sway), curtain.y + 0.06 * Math.cos(sway))
      aurora.rotate(curtain.angle + 0.09 * Math.sin(sway - 0.7))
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
      const cy = height * (0.52 + 0.032 * Math.cos(phase))
      const hx = width * (0.28 + 0.026 * Math.sin(phase + 1))
      const hy = height * (0.27 + 0.025 * Math.cos(phase * 2))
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
        bevel: 41, shadow: dark ? 0.26 : 0.14, shadowSoftness: 18, shadowOffset: 8,
        strength: 0.95, color: tint, surface, edgeClear: 0,
        border: dark ? [0.71, 0.83, 1] : [1, 1, 1],
        borderAlpha: dark ? 0.37 : 0.75,
        refraction: {
          paint, refract: 46, magnify: 0.11, dispersion: 0.64,
          blurCenter: 0.6, blurEdge: 2.2, frost: dark ? 0.24 : 0.17,
        },
        tune: {
          rim: 1.4, rimWidth: 1.15, inner: 0.68, reflection: 1.06, caustic: 0.62,
          iridescence: { intensity: dark ? 0.81 : 0.86, angle: -1.96 + 0.4 * Math.sin(phase + 0.55) },
        },
        cursorLight: true, pointerLight: false,
        screenX: box.left + cx / resolution,
        screenY: box.top + cy / resolution,
        scale: 1 / resolution,
      }
    },
    drawn: () => { ready.value = true },
    lost: () => {
      gpuAvailable = false
      ready.value = false
    },
  }

  const advance = () => {
    const now = performance.now()
    const delta = Math.min(0.12, (now - clock) / 1000)
    clock = now
    // Hold the scene still while the page sweep takes its picture.
    if (document.documentElement.hasAttribute('data-sweep') || document.querySelector('[data-glass-gather]')) return
    phase = (phase + delta * turn / 17) % turn
    if (now - lastAurora >= auroraInterval) drawAurora(now)
    if (gpuAvailable) {
      view.repaint = true
      engine?.wake()
    }
  }

  function syncAnimation() {
    if (view.visible && !document.hidden && !reducedMotion.matches) {
      if (timer) return
      clock = performance.now()
      timer = window.setInterval(advance, frameInterval)
    } else {
      window.clearInterval(timer)
      timer = 0
    }
  }

  const invalidate = () => {
    page = getComputedStyle(document.documentElement).getPropertyValue('--page').trim()
    dark = document.documentElement.classList.contains('dark')
    const fieldWidth = backdrop.clientWidth
    const fieldHeight = backdrop.clientHeight
    const scale = Math.min(1, 680 / Math.max(1, fieldWidth), 440 / Math.max(1, fieldHeight))
    const rasterWidth = Math.max(1, Math.round(fieldWidth * scale))
    const rasterHeight = Math.max(1, Math.round(fieldHeight * scale))
    if (backdrop.width !== rasterWidth) backdrop.width = rasterWidth
    if (backdrop.height !== rasterHeight) backdrop.height = rasterHeight
    drawAurora(performance.now())
    view.dirty = true
    if (gpuAvailable) engine?.wake()
  }
  const visibility = new IntersectionObserver(([entry]) => {
    view.visible = entry.isIntersecting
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
  reducedMotion.addEventListener('change', syncAnimation)
  engine?.add(view)

  dispose = () => {
    window.clearInterval(timer)
    visibility.disconnect()
    resize.disconnect()
    theme.disconnect()
    document.removeEventListener('visibilitychange', syncAnimation)
    reducedMotion.removeEventListener('change', syncAnimation)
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
      <canvas ref="canvas" class="hero-glass-canvas" :style="{ transform: `scale(${1 / resolution})` }" />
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
  --sky: rgb(96 157 255 / 0.48);
  --violet: rgb(172 137 242 / 0.32);
  --teal: rgb(108 211 212 / 0.3);
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  background-color: var(--page);
}

.hero-glass-field[width='0'] {
  background-image:
    radial-gradient(ellipse 22% 92% at 72% 5%, var(--violet), transparent 100%),
    radial-gradient(ellipse 28% 84% at 59% 11%, var(--sky), transparent 100%),
    radial-gradient(ellipse 25% 69% at 43% 18%, var(--teal), transparent 100%);
}

.dark .hero-glass-field {
  --sky: rgb(91 148 255 / 0.35);
  --violet: rgb(183 150 248 / 0.22);
  --teal: rgb(107 224 222 / 0.2);
}

.hero-glass-stage {
  position: absolute;
  left: 50%;
  top: 50%;
  width: min(1150px, max(100%, 590px));
  height: min(730px, 100%);
  transform: translate(-50%, -50%);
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
  border-inline-start-color: rgb(86 212 244 / 0.64);
  border-block-end-color: rgb(248 204 96 / 0.56);
  border-radius: 40% 57% 46% 56% / 54% 49% 55% 44%;
  background: linear-gradient(145deg, rgb(255 255 255 / 0.42), transparent 61%, rgb(143 180 241 / 0.25));
  box-shadow: 0 22px 50px rgb(47 82 132 / 0.12), inset 0 3px 16px rgb(255 255 255 / 0.55);
  backdrop-filter: blur(4px);
  transform: rotate(-11deg);
}

.dark .hero-glass-fallback {
  border-color: rgb(179 206 255 / 0.36);
  border-inline-start-color: rgb(95 206 242 / 0.55);
  border-block-end-color: rgb(252 196 111 / 0.5);
  background: linear-gradient(145deg, rgb(153 190 255 / 0.23), transparent 58%, rgb(86 133 220 / 0.2));
  box-shadow: 0 22px 50px rgb(0 0 0 / 0.24), inset 0 3px 16px rgb(133 177 255 / 0.29);
}
</style>
