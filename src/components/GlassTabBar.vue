<script setup lang="ts">
import { computed, onMounted, ref, watch, type VNode } from 'vue'
import GlassLayer from './upstream/GlassLayer.vue'
import GlassTravelLens from './upstream/GlassTravelLens.vue'

export interface GlassTabBarItem {
  value: string
  label: string
  disabled?: boolean
}

export type GlassTabBarMode = 'both' | 'icon' | 'text'

export interface GlassTabBarProps {
  modelValue: string | null
  items: readonly GlassTabBarItem[]
  label?: string
  /** By default, 'both' collapses to 'icon'. Missing icons fall back to labels. */
  mode?: GlassTabBarMode | { expanded?: GlassTabBarMode; collapsed?: GlassTabBarMode }
  inline?: boolean
  collapseOnScroll?: boolean
  scrollTarget?: HTMLElement | null
  searchLabel?: string
  searchActive?: boolean
  tint?: number
  blur?: number
  live?: boolean
}

const props = withDefaults(defineProps<GlassTabBarProps>(), {
  label: 'Navigation', mode: 'both', collapseOnScroll: true, tint: 0.7, blur: 7,
})
const emit = defineEmits<{ 'update:modelValue': [value: string]; search: [] }>()
defineSlots<{
  icon?(props: { item: GlassTabBarItem; index: number; active: boolean }): VNode[]
  search?(): VNode[]
}>()
const bar = ref<HTMLElement>()
const track = ref<HTMLElement>()
// Only the lens follows the press. The current page stays put until release.
const preview = ref<string | null>(null)
const highlighted = computed(() => preview.value ?? props.modelValue)
let pointer: number | null = null
const pointerFocus = ref(false)
const compact = ref(false)
const expandedMode = computed(() => typeof props.mode === 'string' ? props.mode : props.mode.expanded ?? 'both')
const displayMode = computed(() => {
  if (!compact.value) return expandedMode.value
  if (typeof props.mode === 'object' && props.mode.collapsed) return props.mode.collapsed
  return expandedMode.value === 'text' ? 'text' : 'icon'
})
const width = ref(0)
const narrow = computed(() => !!props.searchLabel && width.value > 0 && width.value < 320)
const joined = computed(() => {
  if (compact.value || props.searchActive) return true
  // Leave room for 4px of padding on each side and a 44px target per tab.
  const splitWidth = narrow.value || expandedMode.value !== 'both' ? 70 : 80
  return width.value > 0 && width.value < splitWidth + 8 + props.items.length * 44
})
// Like GlassTabs, let the track fill define the edge. The moving lens has its own optics.
const optics = { saturation: 1.5, light: 0, mirror: 0, shadow: 0 }

// A route or search can change the whole background without scrolling.
function refresh() {
  bar.value?.dispatchEvent(new Event('glass-refresh'))
}
watch([() => props.modelValue, () => props.searchActive], refresh, { flush: 'post' })

onMounted(() => {
  watch(() => !!props.searchLabel, (hasSearch, _, cleanup) => {
    const host = bar.value
    if (!hasSearch || !host) return
    const observer = new ResizeObserver(([entry]) => { width.value = entry.contentRect.width })
    observer.observe(host)
    cleanup(() => {
      observer.disconnect()
      width.value = 0
    })
  }, { immediate: true })

  // A filtered list may change under the bar without moving its scroll position.
  watch(() => props.scrollTarget, (target, _, cleanup) => {
    if (!target || target.contains(bar.value ?? null)) return
    const observer = new MutationObserver(refresh)
    observer.observe(target, { childList: true, subtree: true, characterData: true })
    cleanup(() => observer.disconnect())
  }, { immediate: true })

  // Accumulate small touch deltas. Ignore bounce at the top and tiny direction reversals.
  watch(() => [props.scrollTarget, props.inline, props.collapseOnScroll] as const, ([target, inline, enabled], _, cleanup) => {
    compact.value = false
    if (!enabled || (inline && !target)) return
    const source = target ?? window
    const offset = () => Math.max(0, target ? target.scrollTop : window.scrollY)
    let anchor = offset()
    const onScroll = () => {
      const y = offset()
      if (y <= 4 || y <= anchor - 12) compact.value = false
      else if (y >= anchor + 24) compact.value = true
      anchor = compact.value ? Math.max(anchor, y) : Math.min(anchor, y)
    }
    source.addEventListener('scroll', onScroll, { passive: true })
    cleanup(() => source.removeEventListener('scroll', onScroll))
  }, { immediate: true })
})

function select(item: GlassTabBarItem) {
  if (!item.disabled && item.value !== props.modelValue) emit('update:modelValue', item.value)
}

// Let the track own the click after capture. This prevents the original button from
// receiving a second tap after a touch drag, even without WebGL or motion.
function press(event: PointerEvent, item: GlassTabBarItem) {
  if (!track.value || pointer !== null || item.disabled || !event.isPrimary || event.button !== 0 || event.defaultPrevented) return
  track.value.setPointerCapture(event.pointerId)
  pointer = event.pointerId
  pointerFocus.value = true
  preview.value = item.value
}

function destinationAt(event: PointerEvent) {
  const root = track.value
  if (!root) return
  const releasing = event.type === 'pointerup'
  if (releasing) {
    const box = root.getBoundingClientRect()
    if (event.clientY < box.top - 12 || event.clientY > box.bottom + 12) return
  }
  // Like GlassTabs, preview the nearest option even past the ends of the track.
  // Only commit a release over an enabled button.
  const buttons = root.querySelectorAll<HTMLButtonElement>('[data-glass-option]')
  let nearest: { item: GlassTabBarItem; button: HTMLButtonElement } | undefined
  let distance = Infinity
  for (const [index, button] of buttons.entries()) {
    const item = props.items[index]
    if (!item || item.disabled) continue
    const r = button.getBoundingClientRect()
    if (event.clientX >= r.left && event.clientX < r.right) return { item, button }
    if (releasing) continue
    const dx = Math.abs(event.clientX - (r.left + r.width / 2))
    if (dx < distance) {
      distance = dx
      nearest = { item, button }
    }
  }
  return nearest
}

function move(event: PointerEvent) {
  if (pointer !== event.pointerId) return
  preview.value = destinationAt(event)?.item.value ?? null
}

function release(event: PointerEvent) {
  if (pointer !== event.pointerId) return
  pointer = null
  preview.value = null
  const destination = event.type === 'pointerup' ? destinationAt(event) : undefined
  // Move focus before navigation so a page that sets focus has the last word.
  const button = destination?.button ?? track.value?.querySelector<HTMLButtonElement>('[aria-current]:enabled')
  if (button && (destination || track.value?.contains(document.activeElement))) {
    button.focus({ preventScroll: true })
    pointerFocus.value = document.activeElement === button
  } else {
    pointerFocus.value = false
  }
  if (destination) select(destination.item)
}

function navigate(event: KeyboardEvent) {
  pointerFocus.value = false
  if (!track.value || event.altKey || event.ctrlKey || event.metaKey) return
  const buttons = Array.from(track.value.querySelectorAll<HTMLButtonElement>('[data-glass-option]:enabled'))
  const current = buttons.indexOf(event.target as HTMLButtonElement)
  if (current < 0) return
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
    : event.key === 'ArrowRight' ? (current + 1) % buttons.length
    : event.key === 'ArrowLeft' ? (current + buttons.length - 1) % buttons.length : -1
  if (next < 0) return
  event.preventDefault()
  buttons[next].focus({ preventScroll: true })
}
</script>

<template>
  <nav ref="bar" class="glass-tab-bar" data-glass-host :aria-label="label"
    :data-mode="$slots.icon ? displayMode : 'text'"
    :style="{ '--bar-tint': tint, '--bar-blur': Math.max(0, blur) + 'px' }"
    :data-inline="inline || undefined" :data-compact="compact || undefined" :data-narrow="narrow || undefined"
    :data-split="!!searchLabel && !joined || undefined">
    <GlassLayer :swell="false" :pull="false" :optics="optics" :tint="tint" :blur="blur" :live="live"
      :droplet="!searchLabel ? 'none' : joined ? 'merged' : 'apart'" />
    <div ref="track" class="bar-track" data-glass-tab-track :data-glass-preview="preview ?? undefined"
      :data-pointer-focus="pointerFocus || undefined" @focusout="pointerFocus = false"
      @keydown="navigate" @pointermove="move" @pointerup="release" @pointercancel="release" @lostpointercapture="release">
      <GlassTravelLens :value="highlighted" orientation="horizontal" />
      <button v-for="(item, index) in items" :key="item.value" class="bar-item" type="button" data-glass-option
        :disabled="item.disabled" :aria-label="item.label" :aria-current="modelValue === item.value ? 'page' : undefined"
        :data-active="highlighted === item.value || undefined" @pointerdown="press($event, item)" @click="select(item)">
        <span v-if="highlighted === item.value" class="bar-highlight" data-glass-highlight aria-hidden="true" />
        <span v-if="$slots.icon && displayMode !== 'text'" class="bar-icon" aria-hidden="true"><slot name="icon" :item="item" :index="index" :active="highlighted === item.value" /></span>
        <span class="bar-label">{{ item.label }}</span>
      </button>
    </div>
    <button v-if="searchLabel" class="bar-search" type="button" data-glass-drop
      :aria-label="searchLabel" :aria-pressed="searchActive" @click="emit('search')">
      <slot name="search">
        <svg aria-hidden="true" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round">
          <circle cx="10" cy="10" r="7" /><path d="m15.5 15.5 5.5 5.5" />
        </svg>
      </slot>
    </button>
  </nav>
</template>

<style scoped>
.glass-tab-bar {
  --bar-height: 64px;
  --bar-color: #161d29;
  --bar-fallback: 255 255 255;
  --bar-active: #0057cd;
  --bar-highlight: rgb(49 78 119 / 12%);
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  width: min(100%, 410px);
  height: var(--bar-height);
  border-radius: 999px;
  color: var(--bar-color);
  user-select: none;
  -webkit-user-select: none;
}
.glass-tab-bar:not([data-inline]) {
  position: fixed;
  z-index: 50;
  inset: auto 0 max(12px, env(safe-area-inset-bottom));
  margin-inline: auto;
  width: min(calc(100% - 24px), 410px);
}
.glass-tab-bar[data-narrow], .glass-tab-bar:not([data-mode="both"]) { --bar-height: 56px; }
.glass-tab-bar[data-compact] { --bar-height: 52px; }
:global(.dark .glass-tab-bar:not([data-glass-tone="light"])), .glass-tab-bar[data-glass-tone="dark"] {
  --bar-color: #f3f6fc;
  --bar-fallback: 25 27 36;
  --bar-active: #8bc6ff;
  --bar-highlight: rgb(210 228 255 / 17%);
}
.bar-track {
  position: relative;
  display: flex;
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 4px;
  box-sizing: border-box;
  border-radius: inherit;
}
.glass-tab-bar button {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.bar-item { flex: 1; min-width: 0; flex-direction: column; }
.bar-item:enabled { touch-action: pinch-zoom; }
.glass-tab-bar button:disabled { opacity: .42; cursor: default; }
.glass-tab-bar button:focus-visible { outline: 2px solid var(--bar-active); outline-offset: -2px; }
.glass-tab-bar [data-pointer-focus] .bar-item:focus-visible { outline: none; }
.bar-highlight { position: absolute; inset: 0; border-radius: inherit; background: var(--bar-highlight); }
[data-glass-moving] .bar-highlight { opacity: 0; }
.glass-tab-bar button[data-active], .glass-tab-bar button[aria-pressed="true"] { color: var(--bar-active); }
.bar-icon, .bar-label { position: relative; pointer-events: none; }
.bar-icon { display: flex; }
.bar-label {
  max-width: 96%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  line-height: 18px;
  font-weight: 600;
}
.bar-icon:empty { display: none; }
.bar-icon:not(:empty) + .bar-label { height: 16px; font-size: 11px; line-height: 16px; }
[data-mode="icon"] .bar-icon:not(:empty) + .bar-label { height: 0; opacity: 0; }
.bar-search { height: 100%; aspect-ratio: 1; flex: none; margin-left: 0; }
/* The gap follows the glass layer's droplet separation, a quarter of its height. */
[data-split] .bar-search { margin-left: calc(var(--bar-height) / 4); }
[data-narrow] .bar-search svg { width: 22px; height: 22px; }
.bar-search:active { transform: scale(.92); }
.glass-tab-bar:not([data-glass-ready]):not([data-split]),
.glass-tab-bar[data-split]:not([data-glass-ready]) > :is(.bar-track, .bar-search) {
  background: rgb(var(--bar-fallback) / var(--bar-tint));
  -webkit-backdrop-filter: blur(var(--bar-blur));
  backdrop-filter: blur(var(--bar-blur));
}
@media (prefers-reduced-motion: no-preference) {
  .glass-tab-bar { transition: height .24s ease-out; }
  .bar-search { transition: margin-left .24s ease-out, transform .18s ease; }
  .bar-icon + .bar-label { transition: height .2s ease, opacity .15s ease; }
}
</style>
