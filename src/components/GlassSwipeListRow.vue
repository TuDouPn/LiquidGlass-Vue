<script setup lang="ts">
import { onBeforeUnmount, ref, useId, watch, type CSSProperties } from 'vue'
import GlassButton from './GlassButton.vue'
import GlassCard from './GlassCard.vue'
import type { GlassSwipeListAction, GlassSwipeListItem } from './swipe-list'
import { followGlass } from './upstream/layer'

const props = defineProps<{
  item: GlassSwipeListItem; actions: readonly GlassSwipeListAction[]; open: boolean;
  radius: number | string; actionRadius: number | string; openLabel: string; closeLabel: string;
  tint?: number; blur?: number; live?: boolean;
}>()
const emit = defineEmits<{ 'update:open': [open: boolean]; action: [action: GlassSwipeListAction] }>()
const actionsId = useId()
const track = ref<HTMLElement>()
const lane = ref<HTMLElement>()
const toggle = ref<HTMLButtonElement>()
const activated = ref(false)
const px = (value: number | string) => typeof value === 'number' ? `${value}px` : value
const MOUSE_THRESHOLD = 4
const TOUCH_THRESHOLD = 8
const REVERSE_THRESHOLD = 16
const ACTION_WIDTH = 84
const ACTION_GAP = 8

const materialOf = (action: GlassSwipeListAction) => action.material ?? (action.color ? 'tinted' : 'clear')

function actionStyle(action: GlassSwipeListAction): CSSProperties {
  const clear = materialOf(action) === 'clear'
  return {
    borderRadius: px(action.radius ?? props.actionRadius),
    '--glass-tint': clear ? action.color : undefined,
    '--glass-swipe-action-tint': clear ? `${Math.min(1, Math.max(0, action.tint ?? 0.6)) * 100}%` : undefined,
    backgroundColor: clear ? undefined : action.color,
    color: !clear && action.color ? '#fff' : undefined,
  }
}

interface Gesture {
  listeners: AbortController
  pointer: number
  pointerType: string
  x: number
  y: number
  reveal: number
  start: number
  extreme: number
  rendered?: number
  targetOpen?: boolean
}
let gesture: Gesture | undefined
onBeforeUnmount(() => {
  gesture?.listeners.abort()
  // The leave hook runs after child effects have been disposed.
  track.value?.setAttribute('data-glass-leaving', '')
})

watch(() => props.open, open => {
  if (open) activated.value = true
  if (!props.live && track.value && activated.value) followGlass(track.value)
}, { immediate: true, flush: 'post' })

function begin(event: PointerEvent) {
  const element = track.value
  if (gesture || !event.isPrimary || event.button !== 0 || !lane.value || !element) return
  const control = event.target instanceof Element && event.target.closest('button, a, input, textarea, select, [contenteditable]')
  if (control && control !== toggle.value) return
  const reveal = lane.value.getBoundingClientRect().width + ACTION_GAP
  if (reveal <= ACTION_GAP) return
  // Starting a text selection can steal pointer capture before the first horizontal move.
  if (event.pointerType === 'mouse' && !control) {
    event.preventDefault()
    element.setPointerCapture(event.pointerId)
  }
  // Continue from the visible position even if the finger catches a row while it settles.
  const transform = getComputedStyle(element).transform
  const offset = transform === 'none' ? 0 : -new DOMMatrixReadOnly(transform).m41
  const start = Math.max(0, Math.min(reveal, offset))
  const listeners = new AbortController()
  gesture = {
    listeners, pointer: event.pointerId, pointerType: event.pointerType,
    x: event.clientX, y: event.clientY, reveal, start, extreme: start,
  }

  // Desktop Chrome can release capture before pointerup. Keep following the mouse
  // across the window until the button is actually released, even outside the row.
  const options = { signal: listeners.signal, capture: true }
  const target: GlobalEventHandlers = event.pointerType === 'mouse' ? window : element
  target.addEventListener('pointermove', move, options)
  target.addEventListener('pointerup', finish, options)
  target.addEventListener('pointercancel', finish, options)
  window.addEventListener('blur', endGesture, { signal: listeners.signal })
}

function swipeOffset(drag: Gesture, event: PointerEvent) {
  const dx = event.clientX - drag.x
  const offset = Math.max(0, Math.min(drag.reveal, drag.start - dx))
  if (drag.targetOpen === undefined) {
    const dy = event.clientY - drag.y
    if (Math.abs(dx) <= Math.abs(dy)) {
      if (Math.abs(dy) >= TOUCH_THRESHOLD && drag.pointerType !== 'mouse') endGesture()
      return
    }
    if (Math.abs(dx) < (drag.pointerType === 'mouse' ? MOUSE_THRESHOLD : TOUCH_THRESHOLD)) return
    drag.targetOpen = dx < 0
  }

  // Follow the last deliberate direction. Ignore small jitters as the finger lifts.
  const delta = offset - drag.extreme
  const threshold = drag.pointerType === 'mouse' && drag.extreme === drag.start ? MOUSE_THRESHOLD : REVERSE_THRESHOLD
  if (Math.abs(delta) >= threshold) drag.targetOpen = delta > 0
  drag.extreme = drag.targetOpen ? Math.max(drag.extreme, offset) : Math.min(drag.extreme, offset)
  return offset
}

function move(event: PointerEvent) {
  const drag = gesture
  const element = track.value
  if (!drag || !element || drag.pointer !== event.pointerId) return
  // Chrome may report a final move with buttons=0 before delivering pointerup.
  if (drag.pointerType === 'mouse' && !(event.buttons & 1)) return
  const starting = drag.targetOpen === undefined
  const offset = swipeOffset(drag, event)
  if (offset === undefined) return
  if (starting) {
    activated.value = true
    element.dataset.dragging = ''
    if (!element.hasPointerCapture(event.pointerId)) element.setPointerCapture(event.pointerId)
  }
  // A finger moving past either end cannot move the row any further.
  if (offset === drag.rendered) return
  drag.rendered = offset
  element.style.transform = `translateX(${-offset}px)`
  if (!props.live) followGlass(element)
}

function keepHorizontalGesture(event: TouchEvent) {
  const drag = gesture
  if (drag?.pointerType !== 'touch' || !event.cancelable || event.touches.length !== 1) return
  const touch = event.touches[0]
  const dx = Math.abs(touch.clientX - drag.x)
  const dy = Math.abs(touch.clientY - drag.y)
  // Pointer capture keeps events on the row. Cancel the browser's pan separately
  // once a horizontal swipe wins, regardless of the finger's later direction.
  if (drag.targetOpen !== undefined || (dx >= TOUCH_THRESHOLD && dx > dy)) event.preventDefault()
}

function endGesture() {
  gesture?.listeners.abort()
  gesture = undefined
  const element = track.value
  if (!element?.hasAttribute('data-dragging')) return
  delete element.dataset.dragging
  element.style.removeProperty('transform')
  if (!props.live) followGlass(element)
}

function finish(event: PointerEvent) {
  const drag = gesture
  if (!drag || drag.pointer !== event.pointerId) return
  if (event.type === 'lostpointercapture' && drag.pointerType === 'mouse') return
  // A very quick flick may only deliver its displacement on pointerup. Once dragging,
  // keep the direction from the last move instead of interpreting release drift as a turn.
  if (event.type === 'pointerup' && drag.targetOpen === undefined) swipeOffset(drag, event)
  endGesture()
  if (event.type === 'pointerup' && drag.targetOpen !== undefined) emit('update:open', drag.targetOpen)
}

function leave(event: PointerEvent) {
  if (gesture?.pointer === event.pointerId && gesture.pointerType !== 'mouse' && gesture.targetOpen === undefined) endGesture()
}

function close(event: KeyboardEvent) {
  if (!props.open) return
  event.stopPropagation()
  toggle.value?.focus({ preventScroll: true })
  emit('update:open', false)
}

function revealAction(event: FocusEvent) {
  const action = event.target
  const bar = lane.value
  if (!(action instanceof HTMLElement) || !action.matches(':focus-visible') || !bar || bar.scrollWidth <= bar.clientWidth) return
  // A modal focus trap can move focus without scrolling the action into view.
  action.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function select(action: GlassSwipeListAction) {
  if (lane.value?.contains(document.activeElement)) toggle.value?.focus({ preventScroll: true })
  emit('action', action)
}
</script>

<template>
  <li class="glass-swipe-row" :data-open="open || undefined"
    :style="{ '--glass-swipe-actions-width': `${actions.length * (ACTION_WIDTH + ACTION_GAP)}px` }"
    @keydown.esc="close">
    <div class="glass-swipe-window">
      <div ref="track" class="glass-swipe-track" @touchmove="keepHorizontalGesture"
        @lostpointercapture.self="finish" @pointerleave="leave">
        <GlassCard class="glass-swipe-card" except=".glass-swipe-actions" :tint="tint" :blur="blur" :live="live" swell
          :style="{ borderRadius: px(radius) }" @pointerdown="begin">
          <div v-if="$slots.leading" class="glass-swipe-leading"><slot name="leading" /></div>
          <div class="glass-swipe-copy" dir="auto">
            <strong>{{ item.title }}</strong>
            <p>{{ item.description }}</p>
          </div>
          <div v-if="$slots.trailing" class="glass-swipe-trailing"><slot name="trailing" /></div>
          <button v-if="actions.length" ref="toggle" class="glass-swipe-toggle" type="button"
            :aria-label="`${open ? closeLabel : openLabel}: ${item.title}`" :aria-expanded="open" :aria-controls="actionsId"
            @click="emit('update:open', !open)">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path v-if="open" d="m10 6 6 6-6 6" />
              <path v-else d="M5 12h.01m6.99 0h.01m6.99 0h.01" />
            </svg>
          </button>
        </GlassCard>
        <div v-if="actions.length" :id="actionsId" ref="lane" class="glass-swipe-actions" :inert="!open" :aria-hidden="!open || undefined"
          @focusin="revealAction">
          <template v-if="activated">
            <GlassButton v-for="action in actions" :key="action.id" class="glass-swipe-action" type="button"
              :class="{ 'glass-swipe-action-tint': materialOf(action) === 'clear' && (action.tint !== undefined || action.color) }"
              :material="materialOf(action)" :tint="action.tint" :pull="false" :live="live"
              :disabled="action.disabled" :style="actionStyle(action)"
              @click="select(action)">{{ action.label }}</GlassButton>
          </template>
        </div>
      </div>
    </div>
  </li>
</template>

<style scoped>
.glass-swipe-row {
  --glass-swipe-row-inset-y: 10px;
  --glass-swipe-slide-duration: 220ms;
  position: relative;
  flex: none;
  min-width: 0;
  margin-block: calc(-1 * var(--glass-swipe-row-inset-y));
}
.glass-swipe-window {
  padding: var(--glass-swipe-row-inset-y) 14px;
  overflow: hidden;
  overflow: clip;
}
.glass-swipe-row[inert]:last-child {
  /* Keep the spark canvas from extending a scrolled list as the final row shrinks. */
  overflow: clip;
  overflow-clip-margin: 32px;
}
.glass-swipe-track {
  --glass-swipe-action-inset: 8px;
  --glass-swipe-reveal: min(calc(var(--glass-swipe-actions-width) + 2 * var(--glass-swipe-action-inset)), max(0px, 100% - 56px));
  display: flex;
  gap: 8px;
  direction: ltr;
  transition: transform var(--glass-swipe-slide-duration) cubic-bezier(.2, .8, .25, 1);
}
.glass-swipe-row[data-open] .glass-swipe-track { transform: translateX(calc(-1 * var(--glass-swipe-reveal))); }
.glass-swipe-track[data-dragging] { transition: none; user-select: none; }
.glass-swipe-card { --glass-card-shadow: none; display: flex; align-items: center; gap: 10px; flex: 0 0 100%; min-width: 0; min-height: 68px; padding: 10px 12px 10px 16px; box-sizing: border-box; touch-action: pan-y pinch-zoom; }
.glass-swipe-copy { display: grid; flex: 1; gap: 3px; min-width: 0; overflow-wrap: anywhere; line-height: 1.35; }
.glass-swipe-copy strong { font-size: 14px; font-weight: 650; }
.glass-swipe-copy p { margin: 0; font-size: 13px; opacity: .78; }
.glass-swipe-leading, .glass-swipe-trailing { flex: none; }
.glass-swipe-toggle { display: grid; place-items: center; width: 44px; height: 44px; flex: none; padding: 0; border: 0; border-radius: 50%; background: transparent; color: inherit; cursor: pointer; }
.glass-swipe-toggle:focus-visible { outline: 2px solid #3291ff; outline-offset: -2px; }
.glass-swipe-toggle:hover { background: color-mix(in srgb, currentColor 8%, transparent); }
.glass-swipe-actions {
  display: flex;
  flex: 0 0 max(0px, var(--glass-swipe-reveal) - 8px);
  align-items: center;
  gap: 8px;
  min-width: 0;
  box-sizing: border-box;
  /* Horizontal scrolling also clips vertically. Let the shadow fade through
     the row's spare space without changing the row height or swipe distance. */
  margin-block: calc(-1 * var(--glass-swipe-row-inset-y));
  padding: calc(var(--glass-swipe-action-inset) + var(--glass-swipe-row-inset-y)) var(--glass-swipe-action-inset);
  overflow: auto hidden;
  scroll-padding-inline: var(--glass-swipe-action-inset);
  mask-image: linear-gradient(transparent, #000 var(--glass-swipe-row-inset-y), #000 calc(100% - var(--glass-swipe-row-inset-y)), transparent);
  scrollbar-width: none;
}
.glass-swipe-row:not([data-open]) .glass-swipe-track:not([data-dragging]) > .glass-swipe-actions {
  visibility: hidden;
  transition: visibility 0s var(--glass-swipe-slide-duration);
}
.glass-swipe-actions::-webkit-scrollbar { display: none; }
.glass-swipe-actions > .glass-swipe-action { flex: 1 0 52px; min-width: 0; min-height: 48px; height: auto; padding: 4px 8px; white-space: normal; overflow-wrap: anywhere; text-align: center; }
.glass-swipe-action-tint:not([data-glass-ready]) {
  background-color: color-mix(in srgb, var(--glass-tint, Canvas) var(--glass-swipe-action-tint), transparent);
}
.glass-swipe-actions > .glass-swipe-action:focus-visible { outline: 2px solid #3291ff; outline-offset: -4px; }
@media (prefers-reduced-motion: reduce) { .glass-swipe-row { --glass-swipe-slide-duration: 0ms; } }
</style>
