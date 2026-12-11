<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import { SPRINGS, clamp, stepSpring, type Spring } from './engine'

const props = defineProps<{ page: number; count: number; vertical: boolean }>()
const indicator = shallowRef<HTMLElement>()

watch(indicator, (element, _, onCleanup) => {
  if (!element?.parentElement) return
  const pill = element
  const row = element.parentElement
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const x: Spring = { x: 0, v: 0 }
  const y: Spring = { x: 0, v: 0 }
  const liquid: Spring = { x: 0, v: 0 }
  let left = 0
  let top = 0
  let direction = 1
  let frame = 0
  let last = 0

  function draw() {
    const glow = clamp(liquid.x)
    const stretch = clamp(liquid.x, -0.12, 1.12)
    const along = 1 + 0.78 * stretch
    const across = 1 + 0.26 * stretch
    const shine = `${50 + direction * 36 * glow}%`
    pill.style.translate = `${x.x}px ${y.x}px`
    const scale = props.vertical ? `${across}, ${along}` : `${along}, ${across}`
    pill.style.transform = `translate(-50%, -50%) scale(${scale})`
    if (glow > 0.003) {
      pill.style.setProperty('--indicator-glass', glow.toFixed(3))
      pill.style.setProperty('--indicator-shine', shine)
    } else {
      pill.style.removeProperty('--indicator-glass')
      pill.style.removeProperty('--indicator-shine')
    }
  }
  const cancel = () => {
    cancelAnimationFrame(frame)
    frame = 0
  }

  function tick(now: number) {
    const dt = Math.max(0, (now - last) / 1000)
    last = now
    const movingX = stepSpring(x, left, SPRINGS.slide, dt)
    const movingY = stepSpring(y, top, SPRINGS.slide, dt)
    // Speed opens the glass and pulls its highlight towards the leading end.
    const speed = props.vertical ? y.v : x.v
    if (Math.abs(speed) > 20) direction = Math.sign(speed)
    const softening = stepSpring(liquid, clamp(Math.abs(speed) / 160), SPRINGS.press, dt)
    draw()
    frame = movingX || movingY || softening ? requestAnimationFrame(tick) : 0
  }

  function place(animate: boolean) {
    const selected = row.querySelector<HTMLElement>(`[data-carousel-page="${props.page}"]`)
    if (!selected) {
      cancel()
      delete pill.dataset.positioned
      return
    }

    left = selected.offsetLeft + selected.offsetWidth / 2
    top = selected.offsetTop + selected.offsetHeight / 2
    if (animate && 'positioned' in pill.dataset && !motion.matches) {
      if (!frame && (left !== x.x || top !== y.x)) {
        last = performance.now()
        frame = requestAnimationFrame(tick)
      }
      return
    }

    cancel()
    x.x = left
    y.x = top
    x.v = y.v = 0
    liquid.x = liquid.v = 0
    draw()
    pill.dataset.positioned = ''
  }

  const settle = () => place(false)
  const stop = watch(() => [props.page, props.count, props.vertical], () => place(true), { flush: 'post', immediate: true })
  const resize = new ResizeObserver(settle)
  resize.observe(row)
  motion.addEventListener('change', settle)
  onCleanup(() => {
    stop()
    resize.disconnect()
    motion.removeEventListener('change', settle)
    cancel()
  })
}, { flush: 'post' })
</script>

<template>
  <span ref="indicator" class="glass-carousel-indicator" :data-vertical="vertical || undefined" aria-hidden="true" />
</template>

<style scoped>
.glass-carousel-indicator {
  --indicator-light-position: var(--indicator-shine, 50%) 22%;
  --indicator-light-angle: 180deg;
  position: absolute;
  z-index: 1;
  top: 0;
  left: 0;
  width: 16px;
  height: 7px;
  border-radius: 999px;
  transform: translate(-50%, -50%);
  pointer-events: none;
  visibility: hidden;
}
.glass-carousel-indicator[data-positioned] { visibility: visible; }
.glass-carousel-indicator[data-vertical] {
  --indicator-light-position: 22% var(--indicator-shine, 50%);
  --indicator-light-angle: 90deg;
  width: 7px;
  height: 16px;
}
.glass-carousel-indicator::before,
.glass-carousel-indicator::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
}
.glass-carousel-indicator::before {
  background: currentColor;
  opacity: calc(1 - var(--indicator-glass, 0) * 0.78);
}
.glass-carousel-indicator::after {
  background:
    radial-gradient(ellipse at var(--indicator-light-position), rgb(255 255 255 / 98%), rgb(232 250 255 / 52%) 28%, transparent 62%),
    linear-gradient(var(--indicator-light-angle), rgb(238 247 255 / 66%), rgb(128 171 232 / 17%) 49%, rgb(213 235 255 / 58%));
  box-shadow:
    inset 0 0 0 0.75px rgb(255 255 255 / 83%),
    inset 0 1px 3px rgb(255 255 255 / 70%),
    0 1px 5px rgb(30 48 80 / 27%);
  backdrop-filter: blur(1px) saturate(1.4);
  opacity: var(--indicator-glass, 0);
}
</style>
