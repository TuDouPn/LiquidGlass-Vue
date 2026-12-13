<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import { SPRINGS, clamp, stepSpring } from './engine'
import { slideFrames } from './spring-motion'

const props = defineProps<{ page: number; count: number; vertical: boolean }>()
const indicator = shallowRef<HTMLElement>()

watch(indicator, (element, _, onCleanup) => {
  if (!element?.parentElement) return
  const pill = element
  const row = element.parentElement
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let motionPath: Animation | undefined
  const cancel = () => {
    motionPath?.cancel()
    motionPath = undefined
    delete pill.dataset.sliding
  }

  let center: { x: number; y: number } | undefined
  function place(animate: boolean) {
    const selected = row.querySelector<HTMLElement>(`[data-carousel-page="${props.page}"]`)
    if (!selected) {
      center = undefined
      cancel()
      delete pill.dataset.positioned
      return
    }

    const left = selected.offsetLeft + selected.offsetWidth / 2
    const top = selected.offsetTop + selected.offsetHeight / 2
    const move = (x: number, y: number, sx = 1, sy = 1) =>
      `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${sx}, ${sy})`
    const slide = animate && 'positioned' in pill.dataset && !motion.matches && !!pill.animate
    // A settled dot already has an exact centre in row coordinates.
    // Only an interrupted spring needs its transformed screen position.
    // Read both rectangles before changing styles to avoid a second layout
    // while the page and the glass controls are updating.
    let from = slide ? center : undefined
    if (slide && motionPath) {
      const before = pill.getBoundingClientRect()
      const box = row.getBoundingClientRect()
      from = {
        x: before.left + before.width / 2 - box.left - row.clientLeft + row.scrollLeft,
        y: before.top + before.height / 2 - box.top - row.clientTop + row.scrollTop,
      }
    }
    center = { x: left, y: top }
    cancel()
    pill.style.transform = move(left, top)
    if (from) {
      const { x, y } = from
      if (Math.hypot(x - left, y - top) < 0.5) return
      const liquid = { x: 0, v: 0 }
      const vertical = props.vertical
      const { frames, duration } = slideFrames({ x, v: 0 }, { x: y, v: 0 }, left, top, (a, b, dt) => {
        const speed = Math.abs(vertical ? b.v : a.v)
        stepSpring(liquid, clamp(speed / 160), SPRINGS.press, dt)
        const stretch = clamp(liquid.x, -0.12, 1.12)
        const along = 1 + 0.78 * stretch
        const across = 1 + 0.26 * stretch
        return vertical ? move(a.x, b.x, across, along) : move(a.x, b.x, along, across)
      })
      frames[frames.length - 1].transform = move(left, top)
      pill.style.setProperty('--indicator-shine', (vertical ? top > y : left > x) ? '86%' : '14%')
      pill.dataset.sliding = ''
      const animation = pill.animate(frames, { duration, fill: 'backwards' })
      motionPath = animation
      animation.onfinish = () => { if (motionPath === animation) cancel() }
    }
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
.glass-carousel-indicator[data-sliding] { --indicator-glass: 0.84; }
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
  transition: opacity 120ms ease-out;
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
