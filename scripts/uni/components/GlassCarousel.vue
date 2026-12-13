<script setup lang="ts" generic="Slide extends { id: string | number; label?: string }">
import { computed, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import {
  Carousel, CarouselContent, CarouselIndicator, CarouselIndicatorGroup, CarouselItem,
  CarouselNext, CarouselPlayToggle, CarouselPrevious, CarouselViewport,
} from '@ui-sdk/vue/carousel'
import GlassButton from './GlassButton.vue'
import GlassCarouselIndicator from './upstream/GlassCarouselIndicator.vue'
import GlassLayer from './upstream/GlassLayer.vue'

const props = withDefaults(defineProps<{
  items: readonly Slide[]
  label: string
  orientation?: 'horizontal' | 'vertical'
  defaultPage?: number
  height?: number | string
  slideSize?: number | string
  /** Set to false for programmatic slide artwork that changes without a DOM mutation. */
  cacheSlides?: boolean
  loop?: boolean
  fade?: boolean
  bend?: boolean
  interval?: number
  autoplay?: boolean
  labels?: { previous?: string; next?: string; pages?: string; page?: string; play?: string; pause?: string }
}>(), {
  orientation: 'horizontal',
  height: '20rem',
  fade: true,
  cacheSlides: true,
})
const page = defineModel<number>()
const playing = ref(props.autoplay)
const controls = ref<HTMLElement>()
const frame = ref<HTMLElement>()
const arrived = ref(false)
let observer: IntersectionObserver | undefined
let glide: Animation | undefined
let handoff: HTMLElement | undefined
let restTimer = 0

const vertical = computed(() => props.orientation === 'vertical')
const multiple = computed(() => props.items.length > 1)
const bent = computed(() => props.bend && multiple.value)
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
watch(() => props.autoplay, enabled => { playing.value = enabled })

function revealControls() {
  arrived.value = true
}

// A tap changes the logical page immediately. Move the actual track on the
// compositor so a busy WebView can still present frames between glass paints.
// Keep native touch scrolling and the SDK's loop/partial-slide layout intact.
function movePage(next: number, details: { reason: string }) {
  if (!['next-press', 'previous-press', 'item-press'].includes(details.reason) ||
      props.loop || vertical.value || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const view = frame.value?.querySelector<HTMLElement>('.glass-carousel-viewport')
  const track = view?.firstElementChild
  const item = track?.children[next - 1]
  if (!view || !track?.animate || !item || view.hasAttribute('data-dragging')) return
  const viewport = view.getBoundingClientRect()
  const before = item.getBoundingClientRect()
  if (!viewport.width || Math.abs(before.width - viewport.width) > 1) return

  const offset = before.left - viewport.left
  if (Math.abs(offset) < 1 && !glide) return
  finishHandoff()
  let delta = offset
  if (glide) {
    glide.cancel()
    delta = item.getBoundingClientRect().left - viewport.left
  }
  view.dataset.glassGlide = ''
  view.scrollLeft += delta
  const animation = track.animate([
    { transform: `translate3d(${offset}px,0,0)` },
    { transform: 'translate3d(0,0,0)' },
  ], {
    duration: 430,
    easing: 'cubic-bezier(.32,.16,.52,1)',
    // Scrolling to the destination and starting the compositor animation are
    // separate operations. Until the animation timeline starts, keep the
    // first transform applied. Older WebViews can otherwise expose the
    // final scroll position for one frame before returning to the start.
    fill: 'backwards',
    delay: !glide && matchMedia('(pointer: coarse)').matches ? -8 : 0,
  })
  glide = animation
  animation.onfinish = () => {
    if (glide !== animation) return
    glide = undefined
    delete view.dataset.glassGlide
  }
}

function finishHandoff() {
  clearTimeout(restTimer)
  if (!handoff) return
  handoff.removeEventListener('scroll', waitForRest)
  delete handoff.dataset.glassHandoff
  handoff = undefined
}

function waitForRest() {
  clearTimeout(restTimer)
  // Give the SDK's 120 ms rest detection and snap spring time to take over.
  restTimer = window.setTimeout(finishHandoff, 240)
}

function releaseGlide() {
  if (!handoff) return
  handoff.addEventListener('scroll', waitForRest, { passive: true })
  waitForRest()
}

function interruptGlide(event: PointerEvent) {
  const view = event.currentTarget as HTMLElement
  const track = view.firstElementChild
  if (!glide || !track) return
  const left = track.getBoundingClientRect().left
  glide.cancel()
  glide = undefined
  // Restore the current visual offset before handing it to native scrolling.
  // Re-enabling mandatory snap on pointerdown would jump to the nearest page.
  handoff = view
  view.dataset.glassHandoff = ''
  view.scrollLeft += track.getBoundingClientRect().left - left
  delete view.dataset.glassGlide
  if (event.pointerType !== 'touch') releaseGlide()
}

watch(controls, element => {
  observer?.disconnect()
  if (!element || arrived.value) return
  if (typeof IntersectionObserver === 'undefined') {
    revealControls()
    return
  }
  observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    observer?.disconnect()
    revealControls()
  })
  observer.observe(element)
}, { flush: 'post' })

onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) playing.value = false
})
onUnmounted(() => {
  observer?.disconnect()
  glide?.cancel()
  finishHandoff()
})
</script>

<template>
  <Carousel
    v-model="page"
    v-model:playing="playing"
    @page-change="movePage"
    class="glass-carousel"
    :data-vertical="vertical || undefined"
    :data-fade="fade && multiple || undefined"
    :data-arrived="arrived || undefined"
    :style="{
      '--glass-carousel-height': cssLength(height),
      '--glass-carousel-slide-size': slideSize === undefined ? undefined : cssLength(slideSize),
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

    <div ref="frame" class="glass-carousel-frame">
      <div class="glass-carousel-screen">
        <div class="glass-carousel-optics" :data-glass-strip="cacheSlides && !vertical && !bent && !fade && !loop && slideSize === '100%' ? '' : undefined" :style="bent ? { filter: `url(#${bendId})` } : undefined">
          <CarouselViewport class="glass-carousel-viewport" data-glass-carousel-viewport
            @pointerdown.capture="interruptGlide" @touchend.passive="releaseGlide" @touchcancel.passive="releaseGlide">
            <CarouselContent class="glass-carousel-track" data-glass-snapshot-overflow>
              <CarouselItem v-for="(item, index) in items" :key="item.id" :aria-label="item.label" class="glass-carousel-item">
                <div class="glass-carousel-face">
                  <slot :item="item" :index="index">{{ item.label }}</slot>
                </div>
              </CarouselItem>
            </CarouselContent>
          </CarouselViewport>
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
            <GlassButton v-bind="arrowProps" data-glass-carousel-control :tint="vertical ? undefined : 0.3" :pull="false" class="glass-carousel-arrow glass-carousel-chrome" :class="`is-${direction}`">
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
            <GlassButton v-bind="playProps" data-glass-carousel-control class="glass-carousel-play glass-carousel-chrome">
              <svg v-if="playing" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
                <path d="M9 6v12m6-12v12" />
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M9 5.8a.75.75 0 0 0-1.15.63v11.14a.75.75 0 0 0 1.15.63l8.6-5.57a.75.75 0 0 0 0-1.26Z" />
              </svg>
            </GlassButton>
          </template>
        </CarouselPlayToggle>
        <div class="glass-carousel-pill glass-carousel-chrome" :class="{ 'has-play': rotation }" data-glass-host data-glass-carousel-control>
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
.glass-carousel[data-vertical] .glass-carousel-frame { padding-inline: calc(var(--carousel-arrow) + 8px); }
.glass-carousel-viewport { min-width: 0; scrollbar-width: none; }
.glass-carousel:not([data-vertical]) .glass-carousel-viewport {
  overscroll-behavior-x: contain;
}
.glass-carousel-viewport[data-glass-glide],
.glass-carousel-viewport[data-glass-handoff] { scroll-snap-type: none !important; overflow-anchor: none; }
.glass-carousel-viewport::-webkit-scrollbar { display: none; }
.glass-carousel[data-vertical] .glass-carousel-viewport { height: var(--glass-carousel-height); }
.glass-carousel[data-fade] .glass-carousel-optics {
  mask-image: linear-gradient(to right, transparent, #000 var(--carousel-edge), #000 calc(100% - var(--carousel-edge)), transparent);
}
.glass-carousel[data-fade][data-vertical] .glass-carousel-optics {
  mask-image: linear-gradient(to bottom, transparent, #000 var(--carousel-edge), #000 calc(100% - var(--carousel-edge)), transparent);
}

.glass-carousel-track { display: flex; gap: var(--carousel-gap); }
@media (pointer: coarse) {
  .glass-carousel-track { will-change: transform; }
  .glass-carousel-face { will-change: transform, opacity; }
}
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
  top: calc(50% - var(--carousel-arrow) / 2);
}
.glass-carousel-arrow.is-previous { inset-inline-start: 0; }
.glass-carousel-arrow.is-next { inset-inline-end: 0; }
.glass-carousel-arrow[aria-disabled='true'] { opacity: 0.42; cursor: default; }
.glass-carousel-arrow svg, .glass-carousel-play svg { width: 20px; height: 20px; pointer-events: none; }
.glass-carousel-arrow.is-previous svg { rotate: 180deg; }
.glass-carousel[data-vertical] .glass-carousel-arrow.is-previous svg { rotate: -90deg; }
.glass-carousel[data-vertical] .glass-carousel-arrow.is-next svg { rotate: 90deg; }
@supports not (rotate: 90deg) {
  .glass-carousel-arrow.is-previous svg { transform: rotate(180deg); }
  .glass-carousel[data-vertical] .glass-carousel-arrow.is-previous svg { transform: rotate(-90deg); }
  .glass-carousel[data-vertical] .glass-carousel-arrow.is-next svg { transform: rotate(90deg); }
}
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
