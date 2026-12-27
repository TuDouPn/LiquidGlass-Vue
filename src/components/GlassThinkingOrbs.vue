<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { createOrbRenderer, scheduleOrb, type ThinkingOrbState } from './thinking-orbs'
import GlassLayer from './upstream/GlassLayer.vue'

const props = withDefaults(defineProps<{
  state?: ThinkingOrbState
  size?: number
  color?: string
  speed?: number
  label?: string
  tint?: number
  live?: boolean
  shimmer?: boolean
  paused?: boolean
}>(), { state: 'thinking', size: 40, speed: 1, shimmer: true })

const canvas = ref<HTMLCanvasElement>()
const text = ref<HTMLSpanElement>()
const size = computed(() => Math.max(12, Math.min(256, props.size)))
let observer: IntersectionObserver | undefined
let theme: MutationObserver | undefined
let motion: MediaQueryList | undefined
let draw: ReturnType<typeof createOrbRenderer> | undefined
const visible = ref(true)
let time = 0
let last = 0
let sweeping = false

function tick(now: number) {
  const delta = Math.max(0, Math.min(.08, (now - last) / 1000))
  last = now
  time += delta * props.speed
  draw?.(props.state, time, delta, false)
  // Sync the highlight to particle paints, including the rest at the end of each sweep.
  if (props.shimmer && text.value) {
    const progress = Math.min(1, (time % 2.2) / (2.2 * .78))
    if (progress < 1 || sweeping) {
      text.value.style.backgroundPositionX = (100 * (1 - progress)).toFixed(2) + '%'
    }
    sweeping = progress < 1
  }
}
function refresh() {
  const still = props.paused || props.speed <= 0 || !!motion?.matches
  const shown = visible.value && !document.hidden && !!draw
  scheduleOrb(tick, shown && !still)
  if (!shown) return
  const el = canvas.value
  const ctx = el?.getContext('2d')
  if (el && ctx) ctx.fillStyle = ctx.strokeStyle = getComputedStyle(el).color
  last = performance.now()
  // Animated updates use the next shared frame, even when several props change.
  if (still) draw?.(props.state, time, 0, true)
}
function resize() {
  const el = canvas.value
  const ctx = el?.getContext('2d')
  if (!el || !ctx) return
  el.width = el.height = Math.round(size.value * Math.min(3, Math.max(2, window.devicePixelRatio)))
  draw = createOrbRenderer(ctx, size.value)
  refresh()
}

onMounted(() => {
  theme = new MutationObserver(refresh)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] })
  theme.observe(canvas.value!.parentElement!, { attributes: true, attributeFilter: ['data-glass-tone'] })
  motion = matchMedia('(prefers-reduced-motion: reduce)')
  motion.addEventListener('change', refresh)
  document.addEventListener('visibilitychange', refresh)
  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver((entries) => {
      visible.value = entries[entries.length - 1].isIntersecting
      refresh()
    })
    observer.observe(canvas.value!)
  }
  resize()
})
watch(size, resize)
watch(() => [props.state, props.color, props.speed, props.paused, props.label], refresh, { flush: 'post' })
onUnmounted(() => {
  observer?.disconnect()
  theme?.disconnect()
  motion?.removeEventListener('change', refresh)
  document.removeEventListener('visibilitychange', refresh)
  scheduleOrb(tick, false)
})
</script>

<template>
  <span class="glass-thinking-orbs" :data-glass-host="label ? '' : undefined"
    :class="label && 'glass-native glass-thinking-pill rounded-full border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900'"
    role="status" aria-atomic="true">
    <GlassLayer v-if="label" material="clear" :tint="tint" :live="live" />
    <canvas ref="canvas" class="glass-thinking-particles" aria-hidden="true" :style="{ width: size + 'px', height: size + 'px', color }" />
    <span v-if="label" ref="text" :class="{ 'glass-thinking-shimmer': shimmer && !paused && speed > 0 && visible }">{{ label }}</span>
    <span v-else class="glass-thinking-sr">{{ state }}</span>
  </span>
</template>

<style scoped>
.glass-thinking-orbs { display: inline-flex; align-items: center; vertical-align: middle; line-height: 1.4; }
.glass-thinking-particles { flex: none; }
.glass-thinking-pill {
  gap: .6em; padding: .38em 1.25em .38em .65em;
  font-weight: 600; letter-spacing: -.015em;
}
@media (prefers-reduced-motion: no-preference) and (forced-colors: none) {
  @supports (background-clip: text) and (-webkit-text-fill-color: transparent) {
    .glass-thinking-shimmer {
      --base: color-mix(in srgb, currentColor 86%, transparent);
      --light: color-mix(in srgb, currentColor 43%, white);
      background: linear-gradient(108deg, var(--base) 38%, var(--light) 50%, var(--base) 62%) 100% 50% / 300% 100% no-repeat;
      background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    [data-glass-tone="dark"] .glass-thinking-shimmer,
    .dark .glass-thinking-pill:not([data-glass-tone]) .glass-thinking-shimmer {
      --base: color-mix(in srgb, currentColor 58%, transparent);
      --light: white;
    }
  }
}
.glass-thinking-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
