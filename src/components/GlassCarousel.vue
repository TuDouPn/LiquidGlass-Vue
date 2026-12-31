<script setup lang="ts" generic="Slide extends { id: string | number; label?: string }">
import { computed, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import {
  Carousel, CarouselContent, CarouselIndicator, CarouselIndicatorGroup, CarouselItem,
  CarouselNext, CarouselPlayToggle, CarouselPrevious, CarouselViewport,
} from '@ui-sdk/vue/carousel'
import GlassButton from './GlassButton.vue'
import GlassCarouselIndicator from './upstream/GlassCarouselIndicator.vue'
import GlassLayer from './upstream/GlassLayer.vue'
import type { GlassCarouselBend, GlassCarouselFade } from './upstream/carousel-edges'

const props = withDefaults(defineProps<{
  items: readonly Slide[]
  label: string
  orientation?: 'horizontal' | 'vertical'
  defaultPage?: number
  height?: number | string
  slideSize?: number | string
  loop?: boolean
  fade?: boolean | GlassCarouselFade
  bend?: boolean | GlassCarouselBend
  interval?: number
  autoplay?: boolean
  labels?: { previous?: string; next?: string; pages?: string; page?: string; play?: string; pause?: string }
}>(), {
  orientation: 'horizontal',
  height: '20rem',
  fade: true,
})
const page = defineModel<number>()
const playing = ref(props.autoplay)
const controls = ref<HTMLElement>()
const arrived = ref(false)
let observer: IntersectionObserver | undefined
let reducedMotion: MediaQueryList | undefined

const vertical = computed(() => props.orientation === 'vertical')
const multiple = computed(() => props.items.length > 1)
const bent = computed(() => props.bend && multiple.value)
const optics = ref<HTMLElement>()
const start = ref<HTMLCanvasElement>()
const end = ref<HTMLCanvasElement>()
const fadeEdge = computed(() => {
  const edge = typeof props.fade === 'object' && props.fade?.edge
  if (typeof edge === 'number') return Number.isFinite(edge) ? Math.max(0, edge) + 'px' : undefined
  return edge || undefined
})
const blur = computed(() => {
  const amount = typeof props.fade === 'object' ? props.fade?.blur : undefined
  return amount && Number.isFinite(amount) ? Math.min(32, Math.max(0, amount)) : 0
})
// Keep the default fade-only carousel free of WebGL edge resources. Changing
// the tuning of a running lens must not recompile or recapture its slides.
const tuning = computed(() => typeof props.bend === 'object' ? { ...props.bend } : {})
let updateEdges: ((options: GlassCarouselBend) => void) | undefined
watch(tuning, value => updateEdges?.(value))
watch([optics, start, end, vertical], ([host, first, last, upright], _, cleanup) => {
  if (!host || !first || !last || typeof ResizeObserver === 'undefined') return
  let disposed = false
  let release: (() => void) | undefined
  cleanup(() => { disposed = true; updateEdges = undefined; release?.() })
  void import('./upstream/carousel-edges').then(({ bindCarouselEdges }) => {
    if (disposed) return
    const edges = bindCarouselEdges(host, [first, last], upright, tuning.value)
    release = edges.dispose
    updateEdges = edges.update
  }).catch(() => { /* The SVG fallback remains active if the optional chunk fails. */ })
}, { flush: 'post' })
const bendId = `glass-carousel-bend-${useId()}`
// Displace only along the scroll axis. Neutral grey in the middle leaves the active slide sharp.
const bendMap = computed(() => {
  const stops = [[0, 224], [4, 185], [9, 141], [14, 128], [86, 128], [91, 115], [96, 71], [100, 32]]
  const gradient = stops.map(([offset, value]) => {
    const red = vertical.value ? 128 : value
    const green = vertical.value ? value : 128
    return `<stop offset="${offset}%" stop-color="rgb(${red},${green},128)"/>`
  }).join('')
  return 'data:image/svg+xml,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">
      <linearGradient id="bend" x2="${vertical.value ? 0 : 1}" y2="${vertical.value ? 1 : 0}">
        ${gradient}
      </linearGradient>
      <rect width="100" height="100" fill="url(#bend)"/>
    </svg>
  `)
})
const rotation = computed(() => multiple.value && (props.autoplay || props.interval !== undefined))
const interval = computed(() => {
  const value = props.interval ?? 5000
  return Number.isFinite(value) && value > 0 ? value : 5000
})
const cssLength = (size: number | string) => typeof size === 'number' ? `${size}px` : size
const directions = ['previous', 'next'] as const

watch(rotation, enabled => {
  if (!enabled) playing.value = false
})
watch(() => props.autoplay, enabled => { playing.value = enabled && !reducedMotion?.matches })

function revealControls() {
  arrived.value = true
}

watch(controls, element => {
  observer?.disconnect()
  if (!element || arrived.value) return
  if (typeof IntersectionObserver === 'undefined') {
    revealControls()
    return
  }
  observer = new IntersectionObserver((entries) => {
    if (!entries[entries.length - 1].isIntersecting) return
    observer?.disconnect()
    revealControls()
  })
  observer.observe(element)
}, { flush: 'post' })

// Stop automatic rotation without overriding the user's Play or Pause choice.
function stopForReducedMotion() {
  if (reducedMotion?.matches) playing.value = false
}
onMounted(() => {
  reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  stopForReducedMotion()
  reducedMotion.addEventListener('change', stopForReducedMotion)
})
onUnmounted(() => {
  reducedMotion?.removeEventListener('change', stopForReducedMotion)
  observer?.disconnect()
})
</script>

<template>
  <Carousel
    v-model="page"
    v-model:playing="playing"
    class="glass-carousel"
    :data-vertical="vertical || undefined"
    :data-fade="!!fade && multiple || undefined"
    :data-arrived="arrived || undefined"
    :style="{
      '--glass-carousel-height': cssLength(height),
      '--glass-carousel-slide-size': slideSize === undefined ? undefined : cssLength(slideSize),
      '--carousel-edge': fadeEdge,
      '--carousel-blur': blur + 'px',
    }"
    :orientation="orientation"
    :aria-label="label"
    :default-page="defaultPage"
    :interval="interval"
    :loop="loop"
    align="center"
    :slides-per-page="1"
    :drag="multiple"
  >
    <svg v-if="bent" class="glass-carousel-filter" aria-hidden="true" focusable="false" width="0" height="0">
      <filter :id="bendId" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feImage :href="bendMap" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="bend" />
        <feDisplacementMap in="SourceGraphic" in2="bend" :scale="vertical ? 22 : 29" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>

    <div class="glass-carousel-frame" :data-glass-share-layout="bent ? '' : undefined">
      <div class="glass-carousel-screen">
        <div ref="optics" class="glass-carousel-optics" :style="bent ? { filter: `url(#${bendId})` } : undefined">
          <CarouselViewport class="glass-carousel-viewport">
            <CarouselContent class="glass-carousel-track" data-glass-snapshot-overflow>
              <CarouselItem v-for="(item, index) in items" :key="item.id" :aria-label="item.label" class="glass-carousel-item">
                <div class="glass-carousel-face">
                  <slot :item="item" :index="index">{{ item.label }}</slot>
                </div>
              </CarouselItem>
            </CarouselContent>
          </CarouselViewport>
          <template v-if="bent">
            <span class="glass-carousel-measure" :hidden="!!blur" aria-hidden="true" />
            <canvas ref="start" class="glass-carousel-edge is-start" aria-hidden="true" width="0" height="0" />
            <canvas ref="end" class="glass-carousel-edge is-end" aria-hidden="true" width="0" height="0" />
          </template>
          <template v-if="multiple && blur">
            <span class="glass-carousel-blur is-start" aria-hidden="true" />
            <span class="glass-carousel-blur is-end" aria-hidden="true" />
          </template>
        </div>
      </div>

      <template v-if="multiple">
        <component
          :is="direction === 'previous' ? CarouselPrevious : CarouselNext"
          v-for="direction in directions"
          :key="direction"
          :aria-label="labels?.[direction] ?? (direction === 'previous' ? 'Previous slide' : 'Next slide')"
        >
          <template #render="{ props: arrowProps }">
            <GlassButton v-bind="arrowProps" :tint="vertical ? undefined : 0.3" :pull="false" class="glass-carousel-arrow glass-carousel-chrome" :class="`is-${direction}`">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m9 5 7 7-7 7" />
              </svg>
            </GlassButton>
          </template>
        </component>
      </template>
    </div>

    <div v-if="multiple" ref="controls" class="glass-carousel-controls">
      <div class="glass-carousel-control-shell">
        <CarouselPlayToggle v-if="rotation" :aria-label="playing ? (labels?.pause ?? 'Pause slideshow') : (labels?.play ?? 'Play slideshow')">
          <template #render="{ props: playProps }">
            <GlassButton v-bind="playProps" class="glass-carousel-play glass-carousel-chrome">
              <svg v-if="playing" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
                <path d="M9 6v12m6-12v12" />
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M9 5.8a.75.75 0 0 0-1.15.63v11.14a.75.75 0 0 0 1.15.63l8.6-5.57a.75.75 0 0 0 0-1.26Z" />
              </svg>
            </GlassButton>
          </template>
        </CarouselPlayToggle>
        <div class="glass-carousel-pill glass-carousel-chrome" :class="{ 'has-play': rotation }" data-glass-host>
          <GlassLayer :swell="false" />
          <CarouselIndicatorGroup :aria-label="labels?.pages ?? 'Choose a slide'" :aria-orientation="orientation" class="glass-carousel-dots" v-slot="{ state }">
            <div class="glass-carousel-dot-row">
              <GlassCarouselIndicator :page="state.page" :count="state.pageCount ?? 0" :vertical="vertical" />
              <CarouselIndicator
                v-for="number in state.pageCount ?? 0"
                :key="number"
                :page="number"
                :data-carousel-page="number"
                :aria-label="`${labels?.page ?? 'Slide'} ${number}`"
                class="glass-carousel-dot"
              >
                <span class="glass-carousel-dot-mark" aria-hidden="true" />
              </CarouselIndicator>
            </div>
          </CarouselIndicatorGroup>
        </div>
      </div>
    </div>
  </Carousel>
</template>

<style scoped>
.glass-carousel {
  --carousel-arrow: 44px;
  --carousel-gap: 12px;
  --carousel-edge: clamp(20px, 11%, 68px);
  --carousel-glass: var(--glass-popover, color-mix(in srgb, Canvas 82%, transparent));
  position: relative;
  width: 100%;
  min-width: 0;
  color: inherit;
}

.glass-carousel-frame { position: relative; min-width: 0; }
.glass-carousel-filter { position: absolute; pointer-events: none; }
.glass-carousel-optics { position: relative; --carousel-axis: to right; }
.glass-carousel[data-vertical] .glass-carousel-optics { --carousel-axis: to bottom; }
.glass-carousel-optics[data-glass-bent] { filter: none !important; }
.glass-carousel-measure { position: absolute; inset: 0 auto auto 0; visibility: hidden; pointer-events: none; }
.glass-carousel[data-fade] .glass-carousel-measure { width: var(--carousel-edge); height: var(--carousel-edge); }
.glass-carousel-optics[data-glass-bent] > .glass-carousel-viewport {
  mask-image: linear-gradient(var(--carousel-axis), transparent var(--bend-depth), #000 var(--bend-end),
    #000 calc(100% - var(--bend-end)), transparent calc(100% - var(--bend-depth)));
}
.glass-carousel-track[data-glass-capture] > .glass-carousel-item > .glass-carousel-face {
  transform: none !important;
  transition: none !important;
  opacity: 1 !important;
}
.glass-carousel-edge, .glass-carousel-blur {
  position: absolute;
  top: 0;
  height: 100%;
  width: var(--edge-size);
  max-width: none;
  pointer-events: none;
}
.glass-carousel-edge { --edge-size: var(--bend-end); visibility: hidden; }
[data-glass-bent] > .glass-carousel-edge { visibility: visible; }
.glass-carousel-blur {
  --edge-size: min(50%, var(--carousel-edge));
  -webkit-backdrop-filter: blur(var(--carousel-blur));
  backdrop-filter: blur(var(--carousel-blur));
  mask-image: linear-gradient(var(--carousel-axis), #000, transparent);
}
.glass-carousel-blur.is-end { mask-image: linear-gradient(var(--carousel-axis), transparent, #000); }
.glass-carousel-optics > .is-start { left: 0; }
.glass-carousel-optics > .is-end { right: 0; }
.glass-carousel[data-vertical] .glass-carousel-optics > :is(.is-start,.is-end) {
  width: 100%;
  height: var(--edge-size);
}
.glass-carousel[data-vertical] .glass-carousel-optics > .is-end { top: auto; bottom: 0; }
.glass-carousel[data-vertical] .glass-carousel-frame { padding-inline: calc(var(--carousel-arrow) + 8px); }
.glass-carousel-viewport { min-width: 0; scrollbar-width: none; }
.glass-carousel-viewport::-webkit-scrollbar { display: none; }
.glass-carousel[data-vertical] .glass-carousel-viewport { height: var(--glass-carousel-height); }
.glass-carousel[data-fade] .glass-carousel-optics:not([data-edge-fade]) {
  mask-image: linear-gradient(to right, transparent, #000 var(--carousel-edge), #000 calc(100% - var(--carousel-edge)), transparent);
}
.glass-carousel[data-fade][data-vertical] .glass-carousel-optics:not([data-edge-fade]) {
  mask-image: linear-gradient(to bottom, transparent, #000 var(--carousel-edge), #000 calc(100% - var(--carousel-edge)), transparent);
}

.glass-carousel-track { display: flex; gap: var(--carousel-gap); }
.glass-carousel[data-vertical] .glass-carousel-track { flex-direction: column; }
.glass-carousel-item {
  flex: 0 0 min(100%, var(--glass-carousel-slide-size, 72%));
  min-width: 0;
  display: grid;
}
.glass-carousel[data-vertical] .glass-carousel-item {
  flex: 0 0 min(var(--glass-carousel-height), var(--glass-carousel-slide-size, var(--glass-carousel-height) * 0.66));
  min-height: 0;
}
.glass-carousel-face {
  display: grid;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border-radius: 22px;
  background: var(--carousel-glass);
  transform: scale(0.94);
  opacity: 0.64;
  transition: opacity 250ms ease, transform 340ms cubic-bezier(.22,.85,.29,1);
}
.glass-carousel-item[data-active] .glass-carousel-face { transform: none; opacity: 1; }

.glass-carousel-chrome {
  border: 1px solid color-mix(in srgb, currentColor 12%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, Canvas 60%, transparent);
  color: inherit;
  box-shadow: 0 4px 12px rgb(0 0 0 / 9%);
  backdrop-filter: blur(10px);
}
.glass-carousel-arrow, .glass-carousel-play {
  display: grid;
  place-items: center;
  width: var(--carousel-arrow);
  height: var(--carousel-arrow);
  padding: 0;
  cursor: pointer;
}
.glass-carousel-arrow {
  position: absolute;
  z-index: 2;
  top: 50%;
  translate: 0 -50%;
}
.glass-carousel-arrow.is-previous { inset-inline-start: 0; }
.glass-carousel-arrow.is-next { inset-inline-end: 0; }
.glass-carousel-arrow[aria-disabled='true'] { opacity: 0.42; cursor: default; }
.glass-carousel-arrow svg, .glass-carousel-play svg { width: 20px; height: 20px; pointer-events: none; }
.glass-carousel-arrow.is-previous svg { rotate: 180deg; }
.glass-carousel[data-vertical] .glass-carousel-arrow.is-previous svg { rotate: -90deg; }
.glass-carousel[data-vertical] .glass-carousel-arrow.is-next svg { rotate: 90deg; }
.glass-carousel:not([data-vertical]):dir(rtl) .glass-carousel-arrow svg { scale: -1 1; }

.glass-carousel-controls {
  position: relative;
  z-index: 2;
  display: grid;
  place-items: center;
  padding-block-start: 14px;
}
.glass-carousel-control-shell {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
}
.glass-carousel-pill { position: relative; min-width: 0; min-height: var(--carousel-arrow); display: grid; place-items: center; }
.glass-carousel-dots {
  max-width: 100%;
}
.glass-carousel-dot-row {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  padding: 0 7px;
}
.glass-carousel-dot {
  position: relative;
  display: grid;
  place-items: center;
  width: 30px;
  height: 42px;
  border: 0;
  border-radius: 999px;
  padding: 0;
  color: inherit;
  background: transparent;
  cursor: pointer;
}
.glass-carousel-dot-mark {
  position: relative;
  width: 7px;
  height: 7px;
  border-radius: 99px;
  background: currentColor;
  opacity: 0.43;
}
.glass-carousel-dot:focus-visible { z-index: 2; }

.glass-carousel button:focus-visible {
  outline: 2px solid var(--focus, Highlight);
  outline-offset: 2px;
}
.glass-carousel-viewport:focus-visible { outline: none; }
.glass-carousel-screen:has(.glass-carousel-viewport:focus-visible) {
  border-radius: 12px;
  outline: 2px solid color-mix(in srgb, var(--focus, Highlight) 65%, transparent);
  outline-offset: 3px;
}

.glass-carousel[data-vertical] .glass-carousel-controls {
  position: absolute;
  padding: 0;
  inset-inline-end: 0;
  inset-block: 0;
}
.glass-carousel[data-vertical] .glass-carousel-arrow { inset-inline: 0 auto; }
.glass-carousel[data-vertical] .glass-carousel-arrow.is-previous { top: calc(50% - 26px); }
.glass-carousel[data-vertical] .glass-carousel-arrow.is-next { top: calc(50% + 26px); }
.glass-carousel[data-vertical] .glass-carousel-control-shell { flex-direction: column; }
.glass-carousel[data-vertical] .glass-carousel-pill { width: var(--carousel-arrow); }
.glass-carousel[data-vertical] .glass-carousel-dots {
  max-height: max(44px, calc(var(--glass-carousel-height) - 16px));
  overflow: auto;
  scrollbar-width: none;
}
.glass-carousel[data-vertical] .glass-carousel-dot-row {
  flex-direction: column;
  flex-wrap: nowrap;
  padding: 7px 0;
}
.glass-carousel[data-vertical] .has-play .glass-carousel-dots {
  max-height: max(44px, calc(var(--glass-carousel-height) - var(--carousel-arrow) - 24px));
}
.glass-carousel[data-vertical] .glass-carousel-dot { flex: 0 0 26px; width: 42px; height: 26px; }
.glass-carousel[data-vertical] .glass-carousel-dot:focus-visible { outline-offset: -3px; }

@media (prefers-reduced-motion: no-preference) {
  .glass-carousel[data-arrived] .glass-carousel-control-shell { animation: carousel-control-arrival 440ms cubic-bezier(.2,.8,.3,1) both; }
}
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .glass-carousel-item { view-timeline: --glass-carousel-slide inline; }
    .glass-carousel[data-vertical] .glass-carousel-item { view-timeline-axis: block; }
    .glass-carousel-face {
      animation: carousel-slide-focus linear both;
      animation-timeline: --glass-carousel-slide;
      transition: none;
    }
  }
}
@keyframes carousel-slide-focus {
  0%, 100% { transform: scale(.94); opacity: .64; }
  38%, 62% { transform: none; opacity: 1; }
}
@keyframes carousel-control-arrival {
  from { opacity: 0; transform: translateY(10px) scale(.92); }
  to { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .glass-carousel-face { transition: none; }
}
</style>
