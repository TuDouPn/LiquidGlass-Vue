<script setup lang="ts">
import { computed, nextTick, shallowRef, watch } from 'vue'
import {
  createDrawerController, Drawer, DrawerBackdrop, DrawerClose, DrawerContent,
  DrawerDescription, DrawerHandle, DrawerOutlet, DrawerTitle, sheetPhysics, type SnapPoint,
} from '@ui-sdk/vue/drawer'
import GlassLayer from './upstream/GlassLayer.vue'
import { followGlass, useGlassTempo, type GlassOptics } from './upstream/layer'
import type { GlassTempo } from './upstream/engine'

defineOptions({ inheritAttrs: false })
export interface GlassSheetProps {
  modelValue: boolean
  title: string
  description?: string
  /** Heights as fractions of the viewport, in (0, 1]. */
  snapPoints?: readonly number[]
  /** A height from snapPoints, not an index. */
  snap?: number
  draggable?: boolean
  dismissible?: boolean
  /** Show the header close button. Defaults to true, independently of dismissible. */
  showClose?: boolean
  tempo?: GlassTempo
  /** Spring speed multiplier for opening, closing and snapping. Overrides tempo. */
  speed?: number
  closeLabel?: string
  handleLabel?: string
  tint?: number
  blur?: number
  dim?: number
  live?: boolean
  optics?: GlassOptics
}

const props = withDefaults(defineProps<GlassSheetProps>(), {
  snapPoints: () => [0.6, 0.9], draggable: true, dismissible: true, showClose: true,
  closeLabel: 'Close', handleLabel: 'Resize sheet', tint: 0.74, blur: 12, dim: 0.28,
})
const emit = defineEmits<{
  'update:modelValue': [open: boolean]
  'update:snap': [height: number]
  'openChangeComplete': [open: boolean]
}>()
const points = computed(() => {
  const values = [...new Set(props.snapPoints.filter(height => height > 0 && height <= 1))]
  return values.length ? values.sort((a, b) => a - b) : [0.6]
})
const selected = computed(() => props.snap === undefined ? undefined
  : points.value.includes(props.snap) ? props.snap : points.value[0])
const tempo = useGlassTempo(() => props.tempo)
const physics = computed(() => {
  const speed = props.speed !== undefined && Number.isFinite(props.speed)
    ? Math.min(3, Math.max(0.5, props.speed))
    : tempo() === 'quick' ? 2 : 1
  return { response: sheetPhysics.ios.response / speed }
})
// The driver needs to commit a gesture synchronously on release. Vue updates
// the parent's prop on the next tick, so reconcile external changes afterwards.
const controller = createDrawerController()
function syncSnap() {
  if (props.modelValue && selected.value !== undefined && controller.getSnapPoint() !== selected.value) {
    controller.setSnapPoint(selected.value)
  }
}
watch([selected, () => props.modelValue], syncSnap, { flush: 'post' })
function changeSnap(point: SnapPoint) {
  if (props.modelValue) fixedHeight.value = undefined
  if (typeof point !== 'number' || point === selected.value) return
  emit('update:snap', point)
  void nextTick(syncSnap)
}
const glass = computed<GlassOptics>(() => ({
  bendMode: 'bezel', bendDepth: 0.12, refraction: 1.6, dispersion: 0.22,
  saturation: 1.4, rimShine: 0.68, light: 0.5, shadow: 0, cursorLight: false,
  borderColor: '#ffffff', borderAlpha: 0.55, ...props.optics,
  dark: { tintColor: '#161821', borderAlpha: props.optics?.borderAlpha ?? 0.3, ...props.optics?.dark },
}))
const frame = shallowRef<HTMLElement>()
// Enter as a single layer already laid out at the target stop. Only dragging
// and changing stops need a new scrollport height on each frame.
const fixedHeight = shallowRef<string>()
watch(() => props.modelValue, open => {
  if (open) {
    const stop = selected.value ?? controller.getSnapPoint()
    const height = typeof stop === 'number' && points.value.includes(stop) ? stop : points.value[0]
    fixedHeight.value = height / points.value[points.value.length - 1] * 100 + '%'
  } else if (frame.value) {
    // A snap or drag may have been interrupted. Carry the actual height out.
    fixedHeight.value = getComputedStyle(frame.value).height
  }
}, { immediate: true })

function complete(open: boolean) {
  if (open && props.modelValue) fixedHeight.value = undefined
  emit('openChangeComplete', open)
}

// Nested lenses sample the sheet itself. A tint change can leave their
// cached backgrounds out of date even though no control moved.
watch([() => props.tint, () => props.blur, () => props.optics], () => {
  if (!props.modelValue) return
  for (const host of frame.value?.querySelectorAll('[data-glass-host]:not([data-glass-viewport])') ?? []) {
    host.dispatchEvent(new Event('glass-refresh'))
  }
}, { flush: 'post' })

// The drawer driver moves the panel with translate and Web Animations. Track its
// geometry through drags and snaps. The exit can carry the last painted frame.
watch(frame, (el, _, cleanup) => {
  if (!el?.parentElement) return
  const panel = el.parentElement
  const follow = () => {
    if (props.modelValue && panel.hasAttribute('data-dragging')) fixedHeight.value = undefined
    if (props.modelValue || props.live) followGlass(el)
  }
  const observer = new MutationObserver(follow)
  observer.observe(panel, { attributes: true, attributeFilter: ['style', 'data-open', 'data-dragging', 'data-snap-point'] })
  follow()
  cleanup(() => observer.disconnect())
}, { flush: 'post' })
</script>

<template>
  <!-- Release the modal pointer guard when closing, even while the exit spring is settling. -->
  <Drawer :model-value="modelValue" :modal="modelValue" driver="pointer" :snap-points="points" :controller="controller" :default-snap-point="selected"
    :dismissible="dismissible" :physics="physics" @update:model-value="emit('update:modelValue', $event)"
    @update:snap-point="changeSnap"
    @open-change-complete="complete">
    <DrawerOutlet v-if="$slots.background" class="glass-sheet-background"><slot name="background" /></DrawerOutlet>
    <DrawerBackdrop data-glass-skip="" class="glass-sheet-backdrop" :style="{ '--sheet-dim': Math.max(0, Math.min(1, dim)) }" />
    <DrawerContent v-bind="$attrs" class="glass-sheet" data-glass-skip="" :data-drawer-no-drag="!draggable ? '' : undefined"
      :style="{ height: points[points.length - 1] * 100 + '%', '--sheet-tint': Math.max(0, Math.min(1, tint)), '--sheet-blur': Math.max(0, blur) + 'px' }">
      <!-- Only the sheet reads the page. Nested controls read its rendered glass and local content. -->
      <div ref="frame" class="glass-sheet-frame" data-glass-snapshot-root="isolated" :data-glass-frozen="!modelValue && !live"
        :style="{ height: fixedHeight }">
        <div data-glass-host="" data-glass-viewport="" class="glass-sheet-surface" aria-hidden="true">
          <GlassLayer backdrop="body" :swell="false" :pull="false" :tint="tint" :blur="blur" :live="live" :optics="glass" />
        </div>
        <DrawerHandle v-if="points.length > 1" class="glass-sheet-handle" :aria-label="handleLabel" />
        <div v-else-if="draggable" class="glass-sheet-handle" aria-hidden="true" />
        <div class="glass-sheet-heading" data-drawer-no-drag="">
          <div>
            <DrawerTitle class="glass-sheet-title">{{ title }}</DrawerTitle>
            <DrawerDescription v-if="description" class="glass-sheet-description">{{ description }}</DrawerDescription>
          </div>
          <DrawerClose v-if="showClose" class="glass-sheet-close" :aria-label="closeLabel">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </DrawerClose>
        </div>
        <div class="glass-sheet-body" data-drawer-no-drag="">
          <slot />
        </div>
        <div v-if="$slots.footer" class="glass-sheet-footer" data-drawer-no-drag=""><slot name="footer" /></div>
      </div>
    </DrawerContent>
  </Drawer>
</template>

<!-- DrawerContent wraps the dialog in its own viewport. Target the named parts directly. -->
<style>
.glass-sheet-backdrop {
  position: fixed;
  inset: 0;
  margin: 0;
  padding: 0;
  border: 0;
  background: rgb(10 14 25 / var(--sheet-dim));
}
.glass-sheet {
  --sheet-visible: var(--drawer-progress, 1);
  position: relative;
  isolation: isolate;
  width: min(100%, 36rem);
  margin: 0 auto;
  flex: none;
  box-sizing: border-box;
  border: 0;
  padding: 0;
  border-radius: 32px 32px 0 0;
  color: #161a23;
  outline: none;
  background: transparent;
  box-shadow: 0 -4px 36px rgb(0 0 0 / .14);
}
.glass-sheet-surface {
  position: absolute;
  inset: 0 0 -96px;
  z-index: -1;
  pointer-events: none;
  border-radius: inherit;
  background: rgb(255 255 255 / var(--sheet-tint));
  -webkit-backdrop-filter: blur(var(--sheet-blur)) saturate(1.4);
  backdrop-filter: blur(var(--sheet-blur)) saturate(1.4);
  box-shadow: inset 0 1px 1px rgb(255 255 255 / .48);
}
.dark .glass-sheet, .glass-sheet-frame:has(> .glass-sheet-surface[data-glass-tone="dark"]) { color: #fafaff; }
.dark .glass-sheet-surface { background: rgb(22 24 33 / var(--sheet-tint)); }
.glass-sheet-frame:has(> .glass-sheet-surface[data-glass-tone="light"]) { color: #161a23; }
/* Keep the scrollport and the optional footer inside the visible part at every stop. */
.glass-sheet-frame {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  border-radius: inherit;
  height: calc(100% * var(--sheet-visible));
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
.glass-sheet-handle, .glass-sheet-close {
  display: grid;
  place-items: center;
  flex: none;
  align-self: center;
  background: transparent;
  padding: 0;
  border: 0;
  border-radius: 999px;
  color: inherit;
  cursor: pointer;
}
.glass-sheet-handle { width: 96px; height: 28px; cursor: grab; touch-action: none; }
[data-dragging] .glass-sheet-handle { cursor: grabbing; }
[data-drawer-no-drag] > .glass-sheet-frame .glass-sheet-handle { cursor: pointer; }
.glass-sheet-handle::before { content: ''; width: 40px; height: 5px; border-radius: inherit; background: currentColor; opacity: .26; }
.glass-sheet-close { width: 36px; height: 36px; background: color-mix(in srgb, currentColor 9%, transparent); }
.glass-sheet-close:hover { background: color-mix(in srgb, currentColor 16%, transparent); }
.glass-sheet-close:focus-visible, .glass-sheet-handle:focus-visible { outline: 2px solid #3291ff; outline-offset: -2px; }
.glass-sheet-heading {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 20px 14px 24px;
  overflow-wrap: anywhere;
}
.glass-sheet-surface + .glass-sheet-heading { padding-top: 18px; }
.glass-sheet-title { font: inherit; font-size: 1.15rem; font-weight: 680; line-height: 1.35; margin: 0; }
.glass-sheet-description { font: inherit; font-size: .875rem; line-height: 1.45; opacity: .72; margin: 4px 0 0; }
.glass-sheet-body { min-height: 0; flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 0 24px 20px; }
.glass-sheet-body:has(+ .glass-sheet-footer) { padding-bottom: 8px; }
.glass-sheet-footer { flex: none; padding: 12px 24px 18px; border-top: 1px solid color-mix(in srgb, currentColor 12%, transparent); }
@media (max-height: 720px) {
  .glass-sheet-heading { padding-bottom: 6px; }
  .glass-sheet-footer { padding-block: 6px 8px; }
}
@media (prefers-reduced-motion: no-preference) {
  .glass-sheet-background { scale: calc(1 - var(--drawer-progress, 0) * .04); }
}
</style>
