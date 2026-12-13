<script setup lang="ts">
// Liquid Glass UI, MIT. Original wheel, drag, flick and settling from glass-date-reel.tsx.
import { DateInputSegment, type DateInputSegmentData } from '@ui-sdk/vue/date-input'
import { TimeInputSegment } from '@ui-sdk/vue/time-input'
import { computed, onUnmounted, shallowRef, watch, type CSSProperties } from 'vue'
import { rubberBand } from './engine'
import { DATE_REEL, NODES, fade, compose, specOf, index, valueAt, reelSegments, type Reels, type GlassDateReelMode } from './date-reel'

const props = defineProps<{
  segment: DateInputSegmentData; disabled: boolean; readOnly: boolean; order: number; reels: Reels;
  locale?: string; step: number; years: [number, number]; mode: GlassDateReelMode;
  ctl: { setValue: (value: string | null) => boolean }; height: number; playing: boolean;
}>()
const el = shallowRef<HTMLDivElement>()
const drum = shallowRef<HTMLSpanElement>()
const lens = shallowRef<HTMLSpanElement>()
const segmentShape = computed((previous: DateInputSegmentData | undefined) => {
  const segment = props.segment
  return previous && previous.type === segment.type && previous.min === segment.min && previous.max === segment.max
    ? previous
    : segment
})
const column = computed(() => specOf(segmentShape.value, props.locale, props.step, props.years))
const labels = computed(() => {
  const spec = column.value
  return Array.from({ length: Math.min(spec.count, 400) }, (_, i) => spec.label(spec.min + i * spec.step))
})
const item = 'absolute inset-x-0 top-1/2 text-center whitespace-nowrap will-change-transform'
const itemStyle: CSSProperties = { height: DATE_REEL.row + 'px', marginTop: -DATE_REEL.row / 2 + 'px', lineHeight: DATE_REEL.row + 'px', opacity: 0 }

watch([el, drum, lens, column], ([element, drumElement, lensElement, spec]) => {
  if (!element || !drumElement || !lensElement) return
  const { reels, segment } = props
    let reel = reels.reels.get(segment.type)
    const raw = segment.value === null ? 0 : index(spec, segment.value)
    const at = spec.cyclic ? raw : Math.max(0, Math.min(spec.count - 1, raw))
    if (!reel) {
      reel = {
        spec,
        pos: at,
        target: at,
        value: segment.value,
        motion: 'rest',
        spring: { x: at, v: 0 },
        pace: DATE_REEL.spring,
        rate: DATE_REEL.friction,
        wait: 0,
        commit: false,
        wheelTarget: at,
        wheelIdle: 0,
        drag: null,
        el: null,
        drum: [],
        lens: [],
        shown: [],
      }
      reels.reels.set(segment.type, reel)
    } else if (reel.spec !== spec) {
      const resting = reel.motion === 'rest'
      reel.spec = spec
      if (resting) reel.pos = reel.target = reel.spring.x = at
    }
    reel.el = element ?? null
    reel.drum = Array.from(drumElement?.children ?? []) as HTMLElement[]
    reel.lens = Array.from(lensElement?.children ?? []) as HTMLElement[]
    reel.shown = []
    reels.draw(reel)

}, { flush: 'post' })
onUnmounted(() => { props.reels.reels.delete(props.segment.type) })

watch([el, column], ([node, spec], _, cleanup) => {
  if (!node) return
  const { reels, segment } = props
    const onWheel = (e: WheelEvent) => {
      const reel = reels.reels.get(segment.type)
      if (!reel || props.disabled || props.readOnly) return
      e.preventDefault()
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * node.clientHeight : e.deltaY
      if (reel.motion !== 'wheel') {
        reel.wheelTarget = reel.motion === 'rest' ? reel.target : reel.pos
        reel.spring.x = reel.pos
      }
      reel.motion = 'wheel'
      reel.commit = true
      reel.wait = 0
      reel.wheelIdle = 0
      reel.wheelTarget += dy / DATE_REEL.wheel
      if (!spec.cyclic) reel.wheelTarget = Math.max(0, Math.min(spec.count - 1, reel.wheelTarget))
      reels.wake()
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    cleanup(() => node.removeEventListener('wheel', onWheel))

}, { flush: 'post' })

  const rowPx = DATE_REEL.drag

  const onPointerDown = (e: PointerEvent) => {
    const { reels, segment, disabled, readOnly, ctl, mode } = props
    const reel = reels.reels.get(segment.type)
    if (!reel || disabled || e.button !== 0) return
    // The press focuses the reel's input (for the keyboard) without placing a caret or selecting,
    // and without the focus ring: an input shows it however it was focused, so a press marks it
    // (`data-pressed`) and the ring waits for a key.
    e.preventDefault()
    const input = (e.currentTarget as HTMLElement).querySelector('input') as HTMLInputElement | null
    if (input) {
      input.dataset.pressed = ''
      input.focus({ preventScroll: true })
    }
    if (readOnly) return
    const target = e.currentTarget as HTMLElement
    target.setPointerCapture(e.pointerId)
    // A reel caught while it turns stops where it is.
    reel.motion = 'drag'
    reel.wait = 0
    reel.drag = { y0: e.clientY, pos0: reel.pos, samples: [{ t: performance.now(), y: e.clientY }], moved: 0, pointer: e.pointerId }
    target.closest('[data-slot]')?.setAttribute('data-dragging', '')
  }

  const onPointerMove = (e: PointerEvent) => {
    const { reels, segment, disabled, readOnly, ctl, mode } = props
    const reel = reels.reels.get(segment.type)
    const drag = reel?.drag
    if (!reel || !drag || drag.pointer !== e.pointerId) return
    drag.moved = Math.max(drag.moved, Math.abs(e.clientY - drag.y0))
    drag.samples.push({ t: performance.now(), y: e.clientY })
    if (drag.samples.length > 8) drag.samples.shift()
    // One row per row of arc at the band: the drum's face moves with the finger.
    const raw = drag.pos0 - (e.clientY - drag.y0) / rowPx
    const { limit, resistance } = DATE_REEL.stretch
    const last = reel.spec.count - 1
    reel.pos = reel.spec.cyclic ? raw : raw < 0 ? -rubberBand(-raw, limit, resistance) : raw > last ? last + rubberBand(raw - last, limit, resistance) : raw
    reels.draw(reel)
  }

  const onPointerUp = (e: PointerEvent) => {
    const { reels, segment, disabled, readOnly, ctl, mode } = props
    const reel = reels.reels.get(segment.type)
    const drag = reel?.drag
    if (!reel || !drag || drag.pointer !== e.pointerId) return
    reel.drag = null
    const target = e.currentTarget as HTMLElement
    target.closest('[data-slot]')?.removeAttribute('data-dragging')
    const { spec } = reel
    // A tap off the band turns the entry that was tapped in.
    if (drag.moved < 4 && e.type === 'pointerup') {
      const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
      const R = DATE_REEL.radius * DATE_REEL.row
      const y = Math.max(-1, Math.min(1, (e.clientY - (box.top + box.height / 2)) / R))
      const rows = Math.asin(y) / DATE_REEL.angle
      reels.settle(reel, reels.land(reel, reel.pos + rows), { commit: true })
      return
    }
    // The finger's speed over its last moves (60 ms), in entries a second: none if it had stopped.
    const now = performance.now()
    const recent = drag.samples.filter((s) => now - s.t < 60)
    const first = recent[0]
    const end = recent[recent.length - 1]
    const span = first && end ? (end.t - first.t) / 1000 : 0
    const v = span > 0.004 ? -((end.y - first.y) / rowPx) / span : 0
    reel.spring.v = v
    const past = !spec.cyclic && (reel.pos < 0 || reel.pos > spec.count - 1)
    if (!past && Math.abs(v) > 0.5) {
      // A flick glides on and slows by friction; it lands on the entry it reaches, and the glide is
      // reshaped a little so that it ends there exactly.
      const target = reels.land(reel, reel.pos + v / DATE_REEL.friction)
      const rate = v / (target - reel.pos)
      if (rate > 1 && rate < 8) {
        reel.target = target
        reel.rate = rate
        reel.motion = 'glide'
        reel.commit = true
        reel.wait = 0
        reels.wake()
        return
      }
      reels.settle(reel, target, { commit: true })
      reel.spring.v = v
      return
    }
    reels.settle(reel, reels.land(reel, reel.pos), { commit: true })
  }

  // Keys the reel takes over from UI SDK. With a minute step, the arrow keys go from entry to entry
  // (UI SDK steps by one minute), and a typed minute between two entries is taken to the nearer one
  // when the reel is left. The year reel ends where its wheel ends (UI SDK's year runs from 1 to
  // 9999 and goes round): Home and End go to its first and last year, and the arrows stop there.
  const onKeyDownCapture = (e: KeyboardEvent) => {
    const { reels, segment, disabled, readOnly, ctl, mode } = props
    const spec = column.value
    reels.keyAt = performance.now()
    if (e.key !== 'Shift' && e.target instanceof HTMLElement) delete e.target.dataset.pressed
    if (readOnly || disabled || segment.value === null) return
    const at = index(spec, segment.value)
    let to: number | null = null
    if (spec.type === 'year') {
      const by = { ArrowUp: 1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key]
      if (e.key === 'Home') to = 0
      else if (e.key === 'End') to = spec.count - 1
      else if (by) to = Math.max(0, Math.min(spec.count - 1, at + by))
    } else if (spec.step > 1) {
      const by = { ArrowUp: 1, ArrowDown: -1, PageUp: 3, PageDown: -3 }[e.key]
      if (by) to = at + by
    }
    if (to === null) return
    e.preventDefault()
    e.stopPropagation()
    ctl.setValue(compose(reelSegments(reels), mode, { [spec.type]: valueAt(spec, to) }))
  }
  const onBlur = (e: FocusEvent) => {
    const { reels, segment, ctl, mode } = props
    const spec = column.value
    delete (e.currentTarget as HTMLElement).dataset.pressed
    if (spec.step === 1 || segment.value === null || segment.value % spec.step === 0) return
    ctl.setValue(compose(reelSegments(reels), mode, { minute: valueAt(spec, index(spec, segment.value)) }))
  }


</script>

<template>
  <div ref="el" :data-reel="segment.type" @pointerdown="onPointerDown" @pointermove="onPointerMove"
    @pointerup="onPointerUp" @pointercancel="onPointerUp" @keydown.capture="onKeyDownCapture"
    class="relative cursor-grab touch-none px-2 text-lg tabular-nums in-data-dragging:cursor-grabbing in-data-disabled:cursor-default in-data-disabled:opacity-50"
    :style="{ height: height + 'px', contain: 'layout style paint', '--reel-i': order }">
    <span aria-hidden="true" class="invisible grid font-medium"
      :style="{ height: DATE_REEL.row + 'px', lineHeight: DATE_REEL.row + 'px', marginTop: (height / 2 - DATE_REEL.row / 2) + 'px' }">
      <span v-for="(label, index) in labels" :key="index" class="col-start-1 row-start-1 whitespace-nowrap">{{ label }}</span>
    </span>
    <span ref="drum" aria-hidden="true" data-reel-drum=""
      class="pointer-events-none absolute inset-x-2 inset-y-0 z-0 text-neutral-500 in-data-reel-intro:opacity-0 dark:text-neutral-400"
      :style="{ transition: fade(playing ? order : 0) }">
      <span v-for="node in NODES" :key="node" data-reel-item="" :class="item" :style="itemStyle" />
    </span>
    <span ref="lens" aria-hidden="true" data-reel-drum="" data-reel-window=""
      class="pointer-events-none absolute inset-x-2 z-[2] overflow-hidden font-medium text-neutral-900 in-data-reel-intro:opacity-0 in-data-invalid:text-[#FF3B30] dark:text-white dark:in-data-invalid:text-[#FF453A]"
      :style="{ top: (height / 2 - DATE_REEL.row / 2) + 'px', height: DATE_REEL.row + 'px', transition: fade(playing ? order : 0) }">
      <span v-for="node in NODES" :key="node" data-reel-item="" :class="item" :style="{ ...itemStyle, top: DATE_REEL.row / 2 + 'px' }" />
    </span>
    <component :is="mode === 'time' ? TimeInputSegment : DateInputSegment" :segment="segment" inputmode="none" @blur="onBlur"
      class="glass-native absolute inset-0 z-[3] size-full cursor-[inherit] appearance-none rounded-xl bg-transparent text-transparent caret-transparent outline-none! placeholder:text-transparent selection:bg-transparent data-pressed:opacity-0 focus-visible:not-data-pressed:ring-2 focus-visible:not-data-pressed:ring-[#3291FF]" />
  </div>
</template>
