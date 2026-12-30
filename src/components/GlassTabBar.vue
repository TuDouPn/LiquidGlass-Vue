<script setup lang="ts">
import { useGlassSurface, type GlassSurface } from './upstream/glass-surface'
import { computed, nextTick, onMounted, onUnmounted, provide, ref, useId, watch, watchEffect, type FunctionalComponent, type VNode } from 'vue'
import { tabBarKey } from './tab-bar-context'
import type { GlassOptics } from './upstream/layer'
import GlassLayer from './upstream/GlassLayer.vue'
import { bindTabBar, tabGeometry } from './upstream/tab-bar'

export interface GlassTabBarItem {
  value: string
  label: string
  disabled?: boolean
}

export type GlassTabBarMode = 'both' | 'icon' | 'text'

export interface GlassTabBarProps {
  surface?: GlassSurface
  lens?: 'liquid' | 'frosted'
  modelValue?: string | null
  defaultValue?: string
  items: readonly GlassTabBarItem[]
  label?: string
  /** By default, 'both' collapses to 'icon'. Missing icons fall back to labels. */
  mode?: GlassTabBarMode | { expanded?: GlassTabBarMode; collapsed?: GlassTabBarMode }
  inline?: boolean
  collapseOnScroll?: boolean
  scrollTarget?: HTMLElement | null
  searchLabel?: string
  searchActive?: boolean
  optics?: GlassOptics
  tint?: number
  blur?: number
  live?: boolean
}

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<GlassTabBarProps>(), {
  label: 'Navigation', mode: 'both', collapseOnScroll: true,
})
const kind = useGlassSurface(() => props.surface)
const emit = defineEmits<{ 'update:modelValue': [value: string]; search: [] }>()
defineSlots<{
  default?(): VNode[]
  icon?(props: { item: GlassTabBarItem; index: number; active: boolean }): VNode[]
  search?(): VNode[]
}>()
// Render panel VNodes in the parent so lens previews only update the nav.
// Without panels, keep a single root for scoped styles and transitions.
const Layout: FunctionalComponent<{ panels?: VNode[] }> = ({ panels }, { slots }) => {
  const nav = slots.default!()[0]
  return panels ? [panels, nav] : nav
}
const initial = props.defaultValue
const local = ref<string>()
const selected = computed(() => props.modelValue === undefined ? local.value ?? null : props.modelValue)
const indexOf = (value: string | null) => props.items.findIndex(item => item.value === value)
const current = () => indexOf(selected.value)
const firstEnabled = () => props.items.findIndex(item => !item.disabled)
const focused = ref<string | null>(null)
const tabStop = computed(() => {
  const index = indexOf(focused.value ?? selected.value)
  return index >= 0 && !props.items[index].disabled ? index : firstEnabled()
})
const id = useId()
const tabId = (index: number) => id + '-tab-' + index
const panelId = (index: number) => id + '-panel-' + index
provide(tabBarKey, { selected, indexOf, tabId, panelId })
// Explicit null means no selection. A controlled parent can reject a change.
watchEffect(() => {
  if (props.modelValue !== undefined) local.value = props.modelValue ?? undefined
  else if (!props.items.some(item => !item.disabled && item.value === local.value)) {
    const preferred = local.value === undefined && props.items.find(item => item.value === initial && !item.disabled)
    local.value = preferred ? preferred.value : props.items[firstEnabled()]?.value
  }
})
const bar = ref<HTMLElement>()
const track = ref<HTMLElement>()
const pill = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
let motion: ReturnType<typeof bindTabBar>
const lensKind = computed(() => props.lens ?? (kind.value === 'liquid' ? 'liquid' : 'frosted'))
watch(current, index => motion?.select(index), { flush: 'post' })
watch(() => props.items.map(item => [item.value, item.disabled]), () => motion?.resize(), { flush: 'post' })
watch([kind, lensKind, () => props.live], () => motion?.invalidate(), { flush: 'post' })
onUnmounted(() => motion?.dispose())
// Only the lens follows the press. The current page stays put until release.
const preview = ref<string | null>(null)
const highlighted = computed(() => preview.value ?? selected.value)
// The lens skips disabled items, but releasing over one must not choose its neighbour.
let overDisabled = false
// Measure once before stretching to keep the pull distance independent of the animation.
let bounds: DOMRect | undefined
let slots: ReturnType<typeof tabGeometry>['slots'] = []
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
const optics = computed(() => ({ pointerLight: false, ...props.optics }))

// A route or search can change the whole background without scrolling.
function refresh() {
  bar.value?.dispatchEvent(new Event('glass-refresh'))
}
watch([selected, () => props.searchActive], refresh, { flush: 'post' })

onMounted(() => {
  // Register after the layer so the lens samples the bar drawn on this frame.
  void nextTick(() => {
    if (!bar.value || !track.value || !pill.value || !canvas.value) return
    motion = bindTabBar(bar.value, track.value, pill.value, canvas.value, {
      live: () => !!props.live, lens: () => lensKind.value,
    })
  })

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
  if (item.disabled || item.value === selected.value) return
  if (props.modelValue === undefined) local.value = item.value
  emit('update:modelValue', item.value)
}

// Let the track own the click after capture. This prevents the original button from
// receiving a second tap after a touch drag, even without WebGL or motion.
function press(event: PointerEvent, item: GlassTabBarItem, index: number) {
  if (!track.value || pointer !== null || item.disabled || !event.isPrimary || event.button !== 0 || event.defaultPrevented) return
  bounds = track.value.getBoundingClientRect()
  const geometry = tabGeometry(track.value)
  slots = geometry.slots
  motion?.press(index, event.clientX - bounds.left, event.clientY - bounds.top, geometry)
  track.value.setPointerCapture(event.pointerId)
  pointer = event.pointerId
  pointerFocus.value = true
  overDisabled = false
  preview.value = item.value
}

function move(event: PointerEvent) {
  if (pointer !== event.pointerId || !bounds) return
  // Use the resting geometry throughout a drag, even when the bar is stretched.
  const x = event.clientX - bounds.left
  let nearest = -1
  let distance = Infinity
  overDisabled = false
  for (let i = 0; i < slots.length; i++) {
    const { x: center, w } = slots[i]
    const inside = x >= center - w / 2 && x < center + w / 2
    if (!props.items[i] || props.items[i].disabled) {
      if (inside) overDisabled = true
      continue
    }
    const dx = Math.abs(x - center)
    if (dx < distance) {
      distance = dx
      nearest = i
    }
  }
  preview.value = props.items[nearest]?.value ?? null
  if (nearest >= 0) motion?.move(x, event.clientY - bounds.top, nearest)
}

function release(event: PointerEvent) {
  if (pointer !== event.pointerId) return
  pointer = null
  // Commit the last preview before the bar springs back. The pointer may be
  // outside the track, and a cancellation or capture loss must never navigate.
  const target = event.type === 'pointerup' && !overDisabled ? preview.value : null
  const index = target === null ? -1 : props.items.findIndex(item => item.value === target && !item.disabled)
  const destination = props.items[index]
  preview.value = null
  bounds = undefined
  slots = []
  motion?.release(!!destination)
  // Move focus before navigation so a page that sets focus has the last word.
  const button = destination
    ? track.value?.querySelectorAll<HTMLButtonElement>('[data-glass-option]')[index]
    : track.value?.querySelector<HTMLButtonElement>('[aria-current]:enabled, [aria-selected="true"]:enabled')
  if (button && (destination || track.value?.contains(document.activeElement))) {
    button.focus({ preventScroll: true })
    pointerFocus.value = document.activeElement === button
  } else {
    pointerFocus.value = false
  }
  if (destination) select(destination)
  // The parent can decline a controlled change.
  void nextTick(() => motion?.select(current()))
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
  <Layout :panels="$slots.default?.()">
    <nav ref="bar" v-bind="$attrs" class="glass-tab-bar" data-glass-host data-glass-track :data-surface="kind" :aria-label="label"
      :data-mode="$slots.icon ? displayMode : 'text'"
      :style="{ '--bar-tint': tint ?? 0.7, '--bar-blur': Math.max(0, blur ?? 12) + 'px' }"
      :data-inline="inline || undefined" :data-compact="compact || undefined" :data-narrow="narrow || undefined"
      :data-split="!!searchLabel && !joined || undefined">
      <GlassLayer :surface="kind" floating :flash="0.25" :slack="{ x: 40, y: 40, fixedWidth: true }" :swell="false" :pull="false" :optics="optics" :tint="tint" :blur="blur" :live="live"
        :droplet="!searchLabel ? 'none' : joined ? 'merged' : 'apart'" />
      <div ref="track" class="bar-track" data-glass-tab-track :data-glass-preview="preview ?? undefined"
        :role="$slots.default ? 'tablist' : undefined" :aria-label="$slots.default ? label : undefined"
        :data-pointer-focus="pointerFocus || undefined" @focusout="pointerFocus = false; focused = null"
        @keydown="navigate" @pointermove="move" @pointerup="release" @pointercancel="release" @lostpointercapture="release">
        <span ref="pill" aria-hidden="true" data-glass-highlight class="bar-pill" />
        <canvas ref="canvas" width="0" height="0" aria-hidden="true" class="bar-lens" />
        <button v-for="(item, index) in items" :key="item.value" class="bar-item" type="button" data-glass-option
          :disabled="item.disabled" :aria-label="item.label" :aria-current="!$slots.default && selected === item.value ? 'page' : undefined"
          :role="$slots.default ? 'tab' : undefined" :id="$slots.default ? tabId(index) : undefined"
          :aria-controls="$slots.default ? panelId(index) : undefined" :aria-selected="$slots.default ? selected === item.value : undefined"
          :tabindex="$slots.default ? (tabStop === index ? 0 : -1) : undefined"
          :data-active="highlighted === item.value || undefined" @focus="focused = item.value"
          @pointerdown="press($event, item, index)" @click="select(item)">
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
  </Layout>
</template>

<style scoped>
.glass-tab-bar {
  --bar-height: 64px;
  --bar-color: #161d29;
  --bar-fallback: 255 255 255;
  --bar-active: var(--tab-bar-accent, #0055b3);
  --bar-highlight: rgb(0 0 0 / 7.5%);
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
  --bar-active: var(--tab-bar-accent, #7ac0ff);
  --bar-highlight: rgb(0 0 0 / 34%);
}
:global(.dark .glass-tab-bar[data-surface="liquid"]:not([data-glass-tone="light"])), .glass-tab-bar[data-surface="liquid"][data-glass-tone="dark"] {
  --bar-highlight: rgb(255 255 255 / 12%);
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
[data-glass-animating] .bar-highlight { opacity: 0; }
.bar-pill { position: absolute; border-radius: inherit; background: var(--bar-highlight); color: var(--bar-active); pointer-events: none; opacity: 0; }
.bar-lens { position: absolute; z-index: 30; pointer-events: none; max-width: none; width: 0; height: 0; opacity: 0; }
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
  .bar-search { transition: margin-left .24s ease-out, transform .18s ease; }
  .bar-icon + .bar-label { transition: height .2s ease, opacity .15s ease; }
  .glass-tab-bar { transition: height .24s ease-out; }
}
</style>
