<script lang="ts">
export interface GlassCounterProps {
  value: number
  /** Turn in the direction the number changed. By default the drums always turn forward. */
  follow?: boolean
  locales?: Intl.LocalesArgument
  format?: Intl.NumberFormatOptions
}
</script>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps<GlassCounterProps>()
const reel = ref<HTMLElement>()
const formatter = computed(() => new Intl.NumberFormat(props.locales, props.format))
const glyphs = computed(() => {
  const { locale, numberingSystem } = formatter.value.resolvedOptions()
  const numbers = new Intl.NumberFormat(locale, { numberingSystem, useGrouping: false })
  return Array.from({ length: 10 }, (_, digit) => numbers.format(digit))
})

const number = computed(() => {
  const parts = formatter.value.formatToParts(props.value)
  let integer = parts.reduce((length, part) => part.type === 'integer' ? length + [...part.value].length : length, 0)
  let fraction = 0
  let exponent = 0
  const cells = parts.flatMap((part, index) => {
    if (part.type === 'integer' || part.type === 'fraction' || part.type === 'exponentInteger') {
      return [...part.value].map(char => ({
        char,
        digit: glyphs.value.indexOf(char),
        key: part.type === 'integer' ? `int-${integer--}`
          : part.type === 'fraction' ? `frac-${fraction++}` : `exp-${exponent++}`,
      }))
    }
    return [{ char: part.value, digit: -1, key: `text-${index}` }]
  })
  return { text: parts.map(part => part.value).join(''), cells }
})

type Drum = {
  cell: HTMLElement
  strip: HTMLElement
  digit: number
  position: number
  from: number
  target: number
  begun: number
  duration: number
  painted: number | undefined
}

const drums = new Map<string, Drum>()
const active = new Set<Drum>()
const wrap = (value: number) => ((value % 10) + 10) % 10
let raf = 0
let lastValue = props.value
let motion: MediaQueryList | undefined
let observer: IntersectionObserver | undefined
let visible = true
let lastGlyphs: string[] | undefined

function rest(drum: Drum) {
  drum.position = drum.digit
  drum.cell.removeAttribute('data-rolling')
}

function advance(drum: Drum, now: number) {
  const progress = Math.min(1, Math.max(0, (now - drum.begun) / drum.duration))
  // Ease out so a stream of new targets can carry on from the visible position.
  drum.position = drum.target + (drum.from - drum.target) * (1 - progress) ** 3
  return progress < 1
}

function paint(drum: Drum) {
  const base = Math.floor(drum.position)
  if (drum.painted !== base) {
    drum.painted = base
    const cells = drum.strip.children
    for (let i = 0; i < cells.length; i++) cells[i].textContent = glyphs.value[wrap(base + i - 1)]
  }
  drum.strip.style.transform = `translateY(${(-100 * (1 + drum.position - base)).toFixed(2)}%)`
  if (!drum.cell.hasAttribute('data-rolling')) drum.cell.setAttribute('data-rolling', '')
}

function tick(now: number) {
  raf = 0
  for (const drum of active) {
    if (advance(drum, now)) paint(drum)
    else {
      rest(drum)
      active.delete(drum)
    }
  }
  if (active.size) raf = requestAnimationFrame(tick)
}

function stop() {
  if (raf) cancelAnimationFrame(raf)
  raf = 0
  for (const drum of active) rest(drum)
  active.clear()
}

function update() {
  const el = reel.value
  if (!el || !motion) return
  const now = performance.now()
  const direction = props.follow && props.value < lastValue ? -1 : 1
  lastValue = props.value
  const changedGlyphs = lastGlyphs !== glyphs.value
  lastGlyphs = glyphs.value
  const canRoll = visible && !motion.matches && !changedGlyphs
  const cells = new Map([...el.querySelectorAll<HTMLElement>('[data-counter-place]')].map(cell => [cell.dataset.counterPlace, cell]))
  for (const [key, drum] of drums) {
    if (cells.get(key) !== drum.cell) {
      active.delete(drum)
      drums.delete(key)
    }
  }
  for (const { key, digit } of number.value.cells) {
    const cell = cells.get(key)
    if (!cell) continue
    const drum = drums.get(key)
    if (!drum) {
      drums.set(key, { cell, strip: cell.lastElementChild as HTMLElement, digit, position: digit, from: digit, target: digit, begun: 0, duration: 0, painted: undefined })
      continue
    }
    if (changedGlyphs) drum.painted = undefined
    if (!canRoll) {
      drum.digit = digit
      rest(drum)
      active.delete(drum)
      continue
    }
    if (digit === drum.digit) continue

    const moving = active.has(drum) && advance(drum, now)
    const from = moving ? drum.position : drum.digit
    const steps = wrap((digit - from) * direction)
    // A drum just past its new target can back up a fraction instead of going nearly all the way around.
    const distance = moving && steps > 9.5 ? steps - 10 : steps
    drum.digit = digit
    if (Math.abs(distance) < 0.001) {
      rest(drum)
      active.delete(drum)
      continue
    }
    drum.from = from
    drum.target = from + distance * direction
    drum.begun = now
    drum.duration = moving ? Math.min(220, 75 + 28 * Math.abs(distance)) : 125 + 35 * Math.abs(distance)
    active.add(drum)
    paint(drum)
  }
  if (active.size && !raf) raf = requestAnimationFrame(tick)
}

watch([number, () => props.value], update, { flush: 'post' })
onMounted(() => {
  motion = matchMedia('(prefers-reduced-motion: reduce)')
  motion.addEventListener('change', stop)
  if (reel.value && typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting
      if (!visible) stop()
    })
    observer.observe(reel.value)
  }
  update()
})
onUnmounted(() => {
  stop()
  observer?.disconnect()
  motion?.removeEventListener('change', stop)
})
</script>

<template>
  <span class="glass-counter">
    <span ref="reel" aria-hidden="true" class="glass-counter-reel">
      <template v-for="{ key, char, digit } in number.cells" :key="key">
        <span v-if="digit >= 0" :data-counter-place="key" class="glass-counter-cell">
          <span class="glass-counter-value">{{ char }}</span>
          <span class="glass-counter-strip"><span></span><span></span><span></span></span>
        </span>
        <span v-else>{{ char }}</span>
      </template>
    </span>
    <span class="sr-only">{{ number.text }}</span>
  </span>
</template>

<style scoped>
.glass-counter-reel {
  display: inline-flex;
  align-items: baseline;
  font-variant-numeric: tabular-nums;
  white-space: pre;
}

.glass-counter-cell {
  position: relative;
  overflow: hidden;
  overflow: clip;
}

.glass-counter-strip {
  display: none;
  position: absolute;
  inset: 0;
}

.glass-counter-strip > span {
  display: block;
  height: 100%;
  text-align: center;
}

.glass-counter-cell[data-rolling] .glass-counter-value { visibility: hidden; }
.glass-counter-cell[data-rolling] .glass-counter-strip { display: block; }

@media (prefers-reduced-motion: reduce) {
  .glass-counter-cell[data-rolling] .glass-counter-value { visibility: visible; }
  .glass-counter-cell[data-rolling] .glass-counter-strip { display: none; }
}
</style>
