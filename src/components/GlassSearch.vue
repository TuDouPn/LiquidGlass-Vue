<script setup lang="ts">
import type { GlassSurface } from './upstream/glass-surface'
// Liquid Glass UI, MIT. Original layer droplets, ranking and expansion from glass-search.tsx at 476bd84.
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList, createCommandController } from '@ui-sdk/vue/command'
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch, type Component } from 'vue'
import { getGlassEngine, stepSpring, type GlassTempo, type Spring } from './upstream/engine'
import GlassLayer from './upstream/GlassLayer.vue'
import { useGlassTempo, type GlassMaterial, type GlassOptics } from './upstream/layer'
import { searchSizes, type FieldSize } from './upstream/field-sizes'
import { SEARCH, SEARCH_QUICK, DROPLETS, FLOW_MASK, ARRIVE_CSS, OPTICS, fallback, svg } from './upstream/search-motion'

export interface GlassSearchItem { value: string; label: string; description?: string; icon?: Component; keywords?: string[]; disabled?: boolean }
export interface GlassSearchLayer {
  value: string; label: string; icon?: Component; items?: GlassSearchItem[];
  search?: (query: string, signal: AbortSignal) => Promise<GlassSearchItem[]>
}
// Letters compare without case or accents (ç = c, İ = i), so "sik" finds "Şikâyet".
const fold = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i')
    .toLowerCase()

/** How well a result answers what was typed: 0 = not at all. The start of the label counts most, then the start of a word, then anywhere, then a keyword. */
function rank(item: GlassSearchItem, typed: string) {
  if (!typed) return 1
  const text = fold(item.label)
  if (text.startsWith(typed)) return 5
  if (text.split(/[\s\-_./]+/).some((word) => word.startsWith(typed))) return 4
  if (text.includes(typed)) return 3
  if (item.keywords?.some((word) => fold(word).includes(typed))) return 2
  return 0
}

type Row = { key: string; item: GlassSearchItem; layer: GlassSearchLayer; score: number }


const props = withDefaults(defineProps<{
  surface?: GlassSurface
  size?: FieldSize
  layers?: GlassSearchLayer[]; items?: GlassSearchItem[]; label: string; placeholder?: string;
  onAction?: (item: GlassSearchItem, layer: GlassSearchLayer) => unknown; defaultLayer?: string | null;
  layersAfter?: number; arrive?: boolean; empty?: string; limit?: number;
  material?: GlassMaterial; tint?: number; blur?: number; optics?: GlassOptics; tempo?: GlassTempo;
}>(), { size: 'md', defaultLayer: null, layersAfter: 2000, empty: '没有找到匹配项', limit: 50, material: 'clear' })
const emit = defineEmits<{ select: [value: string]; layerChange: [value: string | null]; queryChange: [value: string] }>()
const query = defineModel<string>({ default: '' })
const { meltMs: MELT_MS } = SEARCH
const layout = computed(() => searchSizes[props.size])
const pitch = computed(() => layout.value.height + layout.value.gap)
const tempo = useGlassTempo(() => props.tempo)
const time = computed(() => tempo() === 'quick' ? SEARCH_QUICK : SEARCH)
const glass = computed(() => ({ ...OPTICS, ...props.optics, dark: { ...OPTICS.dark, ...props.optics?.dark } }))
const controller = createCommandController()
const layer = ref(props.defaultLayer)
const layers = computed(() => props.layers ?? [{ value: 'components', label: '组件', items: props.items }])
const chosen = computed(() => layers.value.find(entry => entry.value === layer.value) ?? null)
const active = computed(() => query.value !== '' || chosen.value !== null)

// Include external v-model edits and edits that return to the same query.
let revision = 0
watch([query, layer], () => { revision++ }, { flush: 'sync' })
onUnmounted(() => { revision++ })

function pick(next: string | null) {
  layer.value = next
  emit('layerChange', next)
  controller.focus()
}
function type(next: string) {
  query.value = next
  emit('queryChange', next)
}

const remote = shallowRef<Record<string, GlassSearchItem[]>>({})
const waiting = ref(0)
watch([query, layer, active, layers], ([typed, selected, searching, sources], _, cleanup) => {
  if (!searching) return
  const asked = sources.filter(entry => entry.search && (!selected || entry.value === selected))
  if (!asked.length) return
  const abort = new AbortController()
  waiting.value = asked.length
  for (const entry of asked) {
    Promise.resolve().then(() => entry.search!(typed, abort.signal)).then(items => {
      if (!abort.signal.aborted) remote.value = { ...remote.value, [entry.value]: items }
    }, () => {}).finally(() => { if (!abort.signal.aborted) waiting.value-- })
  }
  cleanup(() => {
    abort.abort()
    // Already resolved rows belong to this query too. They must not accept Enter while the next one loads.
    remote.value = {}
    waiting.value = 0
  })
})

const results = computed(() => {
  if (!active.value) return { rows: [], answered: new Set<GlassSearchLayer>() }
  const typed = fold(query.value.trim())
  const seen = new Set<string>()
  const found: Row[] = []
  for (const source of layers.value) {
    if (chosen.value && source !== chosen.value) continue
    const own = (source.items ?? []).map(item => ({ item, score: rank(item, typed) }))
    const sent = (remote.value[source.value] ?? []).map(item => ({ item, score: Math.max(1, rank(item, typed)) }))
    for (const { item, score } of [...own, ...sent]) {
      const key = source.value + ':' + item.value
      if (score <= 0 || seen.has(key)) continue
      seen.add(key)
      found.push({ key, item, layer: source, score })
    }
  }
  return { rows: found.sort((a, b) => b.score - a.score).slice(0, Math.max(1, props.limit)), answered: new Set(found.map(row => row.layer)) }
})
const rows = computed(() => results.value.rows)
const chips = computed(() => chosen.value ? [] : layers.value.filter(source => results.value.answered.has(source)))
const top = computed(() => rows.value[0])
const completion = computed(() => {
  const typed = query.value
  const label = top.value?.item.label
  return label && typed && typed.length < 32 && label.length > typed.length && fold(label.slice(0, typed.length)) === fold(typed) ? label.slice(typed.length) : ''
})
const loading = computed(() => waiting.value > 0)
const open = computed(() => active.value && (rows.value.length > 0 || !loading.value))
const leaving = ref(false)
const shown = shallowRef({ rows: rows.value, chips: chips.value, root: !chosen.value })
watch([open, rows, chips, chosen], ([opened, rows, chips, chosen], [was]) => {
  if (opened) shown.value = { rows, chips, root: !chosen }
  if (opened !== was) leaving.value = !opened
}, { flush: 'sync' })

const host = shallowRef<HTMLDivElement>()
const clip = shallowRef<HTMLDivElement>()
const body = shallowRef<HTMLDivElement>()
const bodyHeight = ref(0)
const width = ref(0)
watch([body, host], ([body, host], _, cleanup) => {
  if (!body || !host) return
  const resize = new ResizeObserver(() => { bodyHeight.value = body.offsetHeight; width.value = host.offsetWidth })
  resize.observe(body)
  resize.observe(host)
  cleanup(() => resize.disconnect())
}, { flush: 'post' })

const focused = ref(false)
const hovered = ref(false)
const rested = ref(false)
const droplets = computed(() => {
  const fit = Math.min(DROPLETS, Math.floor((width.value - layout.value.minBody) / pitch.value))
  return layers.value.length > 1 && fit > 1 ? layers.value.slice(0, fit) : []
})
const waitable = computed(() => (focused.value || hovered.value) && !active.value && droplets.value.length > 0)
watch([waitable, () => props.layersAfter], ([canWait, delay], _, cleanup) => {
  if (!canWait) { rested.value = false; return }
  const timer = setTimeout(() => { rested.value = true }, Math.max(0, delay))
  cleanup(() => clearTimeout(timer))
})
const apart = computed(() => waitable.value && rested.value)
const room = computed(() => droplets.value.length * pitch.value)
const focus = `(var(--glass-drop-out, 1) - ${SEARCH.iconFrom}) / ${Math.max(0.01, SEARCH.iconTo - SEARCH.iconFrom)}`
const melting = ref(false)
watch(apart, (isApart, _, cleanup) => {
  melting.value = !isApart
  if (isApart) return
  const timer = setTimeout(() => { melting.value = false }, MELT_MS)
  cleanup(() => clearTimeout(timer))
}, { flush: 'sync' })

const spring: Spring = { x: layout.value.height, v: 0 }
const goal = computed(() => layout.value.height + (open.value && !melting.value ? bodyHeight.value : 0))
watch([host, clip, goal, open, time, layout], ([element, inside, goal, open, time, size], previous, cleanup) => {
  if (!element || !inside) return
  const land = () => {
    spring.x = goal
    spring.v = 0
    element.style.height = inside.style.height = goal + 'px'
    element.dispatchEvent(new Event('glass-measure'))
    if (!open) leaving.value = false
  }
  if (previous[5] !== size || matchMedia('(prefers-reduced-motion: reduce)').matches ||
      (open && Math.abs(spring.v) <= .5 && spring.x > size.height + .5)) return land()
  const advance = (dt: number) => {
    const { mass, stiffness, damping } = open ? time.opening : time.closing
    const m = Math.max(.05, mass)
    const k = Math.max(1, stiffness)
    const moving = stepSpring(spring, goal, { omega: Math.sqrt(k / m), zeta: Math.max(.05, damping) / (2 * Math.sqrt(k * m)) }, Math.min(dt, 1 / 30))
    inside.style.height = element.style.height
    element.style.height = Math.max(size.height * .85, spring.x).toFixed(2) + 'px'
    element.dispatchEvent(new Event('glass-measure'))
    if (!moving) land()
    return moving
  }
  const engine = getGlassEngine()
  if (engine) { cleanup(engine.drive(advance)); return }
  let raf = 0
  let last = 0
  const tick = (now: number) => {
    const dt = last ? (now - last) / 1000 : 1 / 60
    last = now
    if (advance(dt)) raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  cleanup(() => cancelAnimationFrame(raf))
}, { flush: 'post' })

const room2 = shallowRef<HTMLDivElement>()
const sizer = shallowRef<HTMLSpanElement>()
const flow = ref(0)
watch([room2, sizer], ([box, text], _, cleanup) => {
  if (!box || !text) return
  const measure = () => { flow.value = text.offsetWidth > box.clientWidth + .5 ? text.offsetWidth : 0 }
  const resize = new ResizeObserver(measure)
  resize.observe(box)
  resize.observe(text)
  cleanup(() => resize.disconnect())
}, { flush: 'post' })
onMounted(() => {
  if (document.getElementById('liquid-glass-search')) return
  const style = document.createElement('style')
  style.id = 'liquid-glass-search'
  style.textContent = ARRIVE_CSS
  document.head.append(style)
})

function onKeyDown(event: KeyboardEvent) {
  const input = event.currentTarget as HTMLInputElement
  const atEnd = input.selectionStart === query.value.length && input.selectionEnd === query.value.length
  if (completion.value && top.value && ((event.key === 'Tab' && !event.shiftKey) || (event.key === 'ArrowRight' && atEnd))) {
    event.preventDefault()
    type(top.value.item.label)
  } else if (event.key === 'Backspace' && !query.value && chosen.value) {
    event.preventDefault()
    pick(null)
  } else if (event.key === 'Escape' && (query.value || chosen.value)) {
    event.preventDefault()
    if (query.value) type('')
    else pick(null)
  }
}
function onPointerDown(event: PointerEvent) {
  if (event.target instanceof Element && event.target.closest('button, input, [role="option"]')) return
  event.preventDefault()
  controller.focus()
}
function select(value: string) {
  const row = rows.value.find(row => row.key === value)
  if (!row) return
  const selected = ++revision
  const result = props.onAction?.(row.item, row.layer)
  void Promise.resolve(result).then(async () => {
    emit('select', row.item.value)
    await nextTick()
    if (selected === revision) type('')
  }, () => {})
  return result
}

const rowClass =
  'flex cursor-pointer items-center outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-current/10 data-[pending]:opacity-60'
const chipClass =
  'glass-native inline-flex shrink-0 cursor-pointer items-center rounded-full bg-current/10 font-medium whitespace-nowrap select-none hover:bg-current/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] [&_svg]:shrink-0'
</script>

<template>
  <Command :controller="controller" :query="query" :filter="false" :status="loading ? 'loading' : 'idle'" :on-action="select"
    @query-change="type" @focusin="focused = true" @focusout="!($event.currentTarget as Element).contains($event.relatedTarget as Node) && (focused = false)"
    @pointerenter="$event.pointerType === 'mouse' && (hovered = true)" @pointerleave="hovered = false"
    :data-glass-arrive="arrive ? '' : undefined"
    :data-glass-search-expanded="open || leaving ? '' : undefined"
    :style="arrive ? { '--glass-search-from': SEARCH.arriveScale, '--glass-search-ms': SEARCH.arriveMs + 'ms' } : undefined"
    class="relative w-80 max-w-full" :class="[layout.field, { 'z-20': open || leaving }]">
    <div ref="host" data-glass-host="" :data-state="open ? 'open' : 'closed'" @pointerdown="onPointerDown"
      class="group/glass absolute inset-x-0 top-0 cursor-text" :class="[layout.field, layout.host, fallback[material]]">
      <GlassLayer :surface="surface" :material="material" :tint="tint ?? 0.74" :blur="blur ?? 3.5" :swell="false" :droplet="apart ? 'apart' : 'merged'" :rest-height="layout.height" :optics="glass" />
      <div ref="clip" class="absolute inset-x-0 top-0 overflow-hidden rounded-[inherit]" :class="layout.field">
        <div :class="[layout.field, layout.input]" class="flex items-center transition-[padding] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"
          :style="{ paddingRight: (apart ? room + layout.gap : layout.end) + 'px', transitionDuration: (apart ? time.rowMs : time.rowBackMs) + 'ms' }">
          <svg v-bind="svg" class="shrink-0" :class="[layout.icon, focused ? 'search-icon-focused' : 'opacity-60']"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <button v-if="chosen" type="button" :aria-label="chosen.label" aria-pressed="true" :class="[chipClass, layout.chip]" @click="pick(null)">
            <component v-if="chosen.icon" :is="chosen.icon" />{{ chosen.label }}
          </button>
          <div ref="room2" class="relative h-full min-w-0 flex-1">
            <CommandInput :aria-label="label" :placeholder="placeholder" autocomplete="off" autocorrect="off"
              :spellcheck="false" enterkeyhint="search" @keydown="onKeyDown"
              class="glass-native search-input relative h-full w-full bg-transparent font-medium placeholder:text-transparent">
              <!-- Command assumes an always-open list. Only the live results are interactive. -->
              <template #render="{ props: inputProps }">
                <input v-bind="inputProps" :aria-expanded="open" />
              </template>
            </CommandInput>
            <span v-if="placeholder" aria-hidden="true" class="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre text-current/50"
              :style="flow && !query ? FLOW_MASK : undefined">
              <span ref="sizer" class="invisible absolute">{{ placeholder }}</span>
              <template v-if="!query">
                <span v-if="flow" data-glass-marquee="" class="flex w-max" :style="{ '--glass-marquee-duration': ((flow + SEARCH.flowGap) / Math.max(1, SEARCH.flowSpeed)).toFixed(2) + 's' }">
                  <span v-for="half in 2" :key="half" :style="{ paddingRight: SEARCH.flowGap + 'px' }">{{ placeholder }}</span>
                </span>
                <template v-else>{{ placeholder }}</template>
              </template>
            </span>
            <span v-if="completion" aria-hidden="true" class="pointer-events-none absolute inset-0 flex items-center overflow-hidden font-medium whitespace-pre">
              <span class="invisible">{{ query }}</span><span class="rounded-[5px] bg-current/15">{{ completion }}</span><span class="truncate font-normal opacity-50"> — {{ top?.layer.label }}</span>
            </span>
          </div>
          <span v-if="open && top && !melting && (top.item.icon || top.layer.icon)" :key="top.key" aria-hidden="true" class="grid shrink-0 place-items-center" :class="layout.result">
            <component :is="top.item.icon ?? top.layer.icon" />
          </span>
        </div>
        <div ref="body">
          <div v-if="open || leaving" aria-hidden="true" class="h-px bg-current/10 transition-opacity duration-200 ease-out motion-reduce:transition-none"
            :class="[layout.line, open ? 'opacity-100' : 'opacity-0']" />
          <div v-if="(open || leaving) && shown.chips.length > 1" class="flex overflow-x-auto [scrollbar-width:none]" :class="layout.chips">
            <button v-for="entry in shown.chips" :key="entry.value" type="button" data-glass-pick="" aria-pressed="false"
              :tabindex="open ? 0 : -1" :class="[chipClass, layout.chip]" @click="pick(entry.value)">
              <component v-if="entry.icon" :is="entry.icon" />{{ entry.label }}
            </button>
          </div>
          <CommandList class="max-h-[min(20rem,60vh)] overflow-y-auto overscroll-contain outline-none" :class="open && rows.length ? layout.list : ''">
            <CommandItem v-for="row in open ? rows : []" :key="row.key" :value="row.key" :label="row.item.label" :disabled="row.item.disabled" data-glass-item="" :class="[rowClass, layout.row]">
              <span aria-hidden="true" class="grid shrink-0 place-items-center" :class="layout.rowIcon"><component :is="row.item.icon ?? row.layer.icon" /></span>
              <span class="min-w-0 flex-1"><span class="block truncate font-medium" :class="layout.title">{{ row.item.label }}</span>
                <span v-if="row.item.description" class="block truncate leading-4 opacity-60" :class="layout.note">{{ row.item.description }}</span></span>
              <span v-if="shown.root" class="shrink-0 pr-1 opacity-50" :class="layout.note">{{ row.layer.label }}</span>
            </CommandItem>
          </CommandList>
          <div v-if="leaving && shown.rows.length" aria-hidden="true" class="max-h-[min(20rem,60vh)] overflow-hidden" :class="layout.list">
            <div v-for="(row, index) in shown.rows" :key="row.key" :data-highlighted="index === 0 ? '' : undefined" :class="[rowClass, layout.row]">
              <span class="grid shrink-0 place-items-center" :class="layout.rowIcon"><component :is="row.item.icon ?? row.layer.icon" /></span>
              <span class="min-w-0 flex-1"><span class="block truncate font-medium" :class="layout.title">{{ row.item.label }}</span>
                <span v-if="row.item.description" class="block truncate leading-4 opacity-60" :class="layout.note">{{ row.item.description }}</span></span>
              <span v-if="shown.root" class="shrink-0 pr-1 opacity-50" :class="layout.note">{{ row.layer.label }}</span>
            </div>
          </div>
          <CommandEmpty v-if="open && !loading && !rows.length" class="text-center opacity-60" :class="layout.empty">{{ empty }}</CommandEmpty>
        </div>
      </div>
      <button v-for="(entry, index) in droplets" :key="entry.value" type="button" data-glass-drop=""
        :aria-label="entry.label" :title="entry.label" aria-pressed="false" :aria-hidden="!apart || undefined"
        :tabindex="apart ? 0 : -1" @click="pick(entry.value)"
        :style="{ right: (droplets.length - 1 - index) * pitch + 'px', translate: 'var(--glass-drop-x, 0px) 0', scale: 'var(--glass-drop-size, 1)' }"
        class="glass-native absolute top-0 grid cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]"
        :class="[layout.drop, { 'pointer-events-none [[data-glass-host]:not([data-glass-ready])_&]:opacity-0': !apart }]">
        <span aria-hidden="true" data-glass-fallback="" class="absolute inset-0 -z-10 rounded-full border border-black/10 bg-white/70 backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/70" />
        <span aria-hidden="true" class="grid place-items-center"
          :style="{ opacity: 'clamp(0, ' + focus + ', 1)', scale: 'calc(' + SEARCH.iconScale + ' + ' + (1 - SEARCH.iconScale) + ' * clamp(0, ' + focus + ', 1))', filter: 'blur(calc((1 - clamp(0, ' + focus + ', 1)) * ' + SEARCH.iconBlur + 'px))' }">
          <component v-if="entry.icon" :is="entry.icon" /><template v-else>{{ entry.label.slice(0, 1) }}</template>
        </span>
      </button>
    </div>
  </Command>
</template>

<style scoped>
.search-input:focus { outline: none; }

.search-icon-focused { color: #176cca; }
.dark .search-icon-focused { color: #8bbfff; }
</style>
