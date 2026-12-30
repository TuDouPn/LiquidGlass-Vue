<script setup lang="ts" generic="Option extends { value: string; label: string; group?: string; disabled?: boolean; keywords?: readonly string[] }">
import type { GlassSurface } from './upstream/glass-surface'
// Liquid Glass UI, MIT. Based on upstream glass-select.tsx at 476bd84.
import { computed, ref, shallowRef, watch, type VNode } from 'vue'
import { matchRanges, matchSegments } from '@ui-sdk/vue/text-match'
import { SelectInput, SelectEmpty, SelectGroup, SelectGroupLabel, Select, SelectContent, SelectItem, SelectLabel, SelectList, SelectTrigger, SelectValue } from '@ui-sdk/vue/select'
import GlassPopupAnchor from './upstream/GlassPopupAnchor.vue'
import GlassPopupSurface from './upstream/GlassPopupSurface.vue'
import type { GlassTempo } from './upstream/engine'
import { LAST_STAGGERED_PLACE, useGlassPopup } from './upstream/popup'
import { selectSizes, type FieldSize } from './upstream/field-sizes'
import { PlainOption, optionStyle } from './upstream/popup-rows'

const props = defineProps<{
  surface?: GlassSurface
  size?: FieldSize
  modelValue?: string | null
  defaultValue?: string | null
  itemToLabel?: (value: string) => string
  label?: string; ariaLabel?: string; options: readonly Option[]; search?: string; empty?: string; placeholder?: string;
  name?: string; disabled?: boolean; required?: boolean; tempo?: GlassTempo; compact?: boolean;
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>()
const slots = defineSlots<{
  trigger?(): VNode[]
  option?(props: { option: Option; index: number; selected: boolean; query: string }): VNode[]
  empty?(props: { query: string }): VNode[]
}>()
const layout = computed(() => selectSizes[props.size ?? 'md'])
const rowClass = computed(() => layout.value.row + ' ' + layout.value.item)
const hasLabel = computed(() => !!props.label?.trim())
const triggerName = computed(() => hasLabel.value ? undefined : props.ariaLabel?.trim() || props.placeholder?.trim() || undefined)
const runs = computed(() => {
  const rows: { group?: string; from: number; items: Option[] }[] = []
  props.options.forEach((item, index) => {
    const last = rows.at(-1)
    if (last && last.group === item.group) last.items.push(item)
    else rows.push({ group: item.group, from: index, items: [item] })
  })
  return rows
})
// Rows after the stagger limit already rise together. Give them the same
// inline value so the browser can share their computed styles on every frame.
const revealIndex = (index: number) => Math.min(LAST_STAGGERED_PLACE, index + Number(!!props.search))
// Controlled rows already know the selection. Only subscribe to the SDK's
// per-item state when it owns the value, including form resets.
const isSelected = (value: string, state: { selected: boolean }) =>
  props.modelValue === undefined ? state.selected : props.modelValue === value
// Keep subtitles out of the trigger and pick up label edits while closed.
const labelFor = (value: string) => props.options.find(item => item.value === value)?.label ?? value
const compactItems = computed(() => props.compact && !props.search
  ? props.options.map(({ value, label, disabled }) => ({ value, label, disabled }))
  : undefined)
// A searchable list renders its own grouped rows. Passing items would
// make the SDK expect pre-filtered data. Mirror the query for highlights.
const query = ref('')
const searchFilter = computed(() => {
  if (!props.search) return
  // The SDK caches filtered rows by filter identity. Refresh that identity
  // when the search fields change, even if the query stays the same.
  const fields = new Map(props.options.map(option =>
    [option.value, [option.label, option.group, ...(option.keywords ?? [])]] as const))
  return (item: { value: string; label?: string }, typed: string) => {
    if (!typed.trim()) return true
    const texts = fields.get(item.value)
    if (texts?.some(text => text && matchRanges(text, typed, 'contains').length)) return true
    // Without an explicit SelectItem label, the SDK reads its rendered text.
    return !!item.label && item.label !== texts?.[0] && matchRanges(item.label, typed, 'contains').length > 0
  }
})
function segments(label: string) {
  const ranges = matchRanges(label, query.value, 'contains')
  return ranges.length ? matchSegments(label, ranges) : [{ text: label, match: true }]
}
// Prepare visible plain rows in small idle batches. A hidden list can be
// partial only until the first user intent. Keep the SDK's normal lazy mount
// for custom slots, groups, filters and very large collections.
const anchor = shallowRef<HTMLElement>()
const prepared = ref(0)
const engaged = ref(false)
const batch = 16
const canPrepare = computed(() => !engaged.value && !props.disabled && !props.search && !props.compact &&
  !slots.option && props.options.length > 0 && props.options.length <= batch * 6 && runs.value.length === 1 && !runs.value[0].group)
function finishPreparing() {
  engaged.value = true
}
watch(() => canPrepare.value ? anchor.value : undefined, (el, _, cleanup) => {
  if (!el || typeof window.requestIdleCallback !== 'function') return
  let timer = 0
  let idle = 0
  const cancel = () => {
    clearTimeout(timer)
    if (idle) window.cancelIdleCallback(idle)
  }
  const more = () => {
    if (!canPrepare.value) return
    prepared.value += batch
    if (prepared.value < props.options.length) idle = window.requestIdleCallback(more)
  }
  const io = new IntersectionObserver(entries => {
    cancel()
    if (!entries[entries.length - 1].isIntersecting) {
      prepared.value = 0
      return
    }
    timer = window.setTimeout(() => { idle = window.requestIdleCallback(more) }, 300)
  })
  io.observe(el)
  cleanup(() => {
    cancel()
    io.disconnect()
    if (!engaged.value) prepared.value = 0
  })
}, { flush: 'post' })

// The SDK prepares the list on hover or focus. On touch, pointerenter comes
// immediately before pointerdown. Let focus/tap mount it after press feedback.
function deferTouchHover(event: PointerEvent) {
  if (event.pointerType !== 'touch') return finishPreparing()
  if (event.target instanceof Element && event.target.matches('[data-slot="select-trigger"]')) {
    event.stopPropagation()
  }
}
const popup = useGlassPopup(() => ({
  surface: props.surface,
  matchWidth: !props.compact,
  tempo: props.tempo,
}))
</script>

<template>
  <Select :filter="searchFilter" :value="modelValue" :default-value="defaultValue" :item-to-label="itemToLabel ?? labelFor"
    :items="compactItems" :placeholder="placeholder" :disabled="disabled" :name="name" :required="required"
    @open-change="finishPreparing" @query-change="query = $event" @update:model-value="emit('update:modelValue', typeof $event === 'string' ? $event : null)">
    <div ref="anchor" @pointerenter.capture="deferTouchHover" @pointerdown.capture="finishPreparing"
      @focusin.capture="finishPreparing" @keydown.capture="finishPreparing"
      class="flex max-w-full flex-col" :class="compact ? 'items-start' : 'w-64 gap-2'">
      <SelectLabel v-if="hasLabel" :class="compact ? 'sr-only' : 'text-sm font-medium text-neutral-900 dark:text-white'">{{ label }}</SelectLabel>
      <SelectTrigger data-glass-host="" :aria-label="triggerName"
        class="glass-native relative flex cursor-pointer items-center rounded-full border border-black/10 bg-white/60 font-medium text-neutral-900 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
        :class="[layout.trigger, compact ? ['justify-center', layout.compact] : ['w-full justify-between', layout.pad]]">
        <GlassPopupAnchor :popup="popup" />
        <SelectValue class="min-w-0 truncate" :class="{ 'sr-only': $slots.trigger }" />
        <slot name="trigger">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 opacity-60" :class="layout.icon"><path d="m6 9 6 6 6-6" /></svg>
        </slot>
      </SelectTrigger>
    </div>
    <SelectContent :keep-mounted="prepared > 0" data-glass-popup="" data-glass-skip="" :side-offset="12"
      class="text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
      :class="[layout.panel, { 'min-w-36': compact }]">
      <GlassPopupSurface :popup="popup" />
      <!-- Keep the SDK's changing anchor measurements on the popup. The
           list only needs its own reveal and motion properties. -->
      <div :data-glass-list="search ? '' : undefined"
        style="--anchor-height: initial; --anchor-width: initial; --available-height: initial; --available-width: initial; --transform-origin: initial; --arrow-offset: initial">
        <div v-if="search" data-glass-item class="m-1 flex items-center gap-2 bg-current/5 focus-within:ring-1 focus-within:ring-[#3291FF]" :class="layout.row">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="shrink-0 opacity-60" :class="layout.icon">
            <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
          </svg>
          <SelectInput :aria-label="search" :placeholder="search" autocomplete="off" autocorrect="off" :spellcheck="false"
            :class="layout.filter" class="glass-native min-w-0 flex-1 outline-none! placeholder:text-current/60" />
        </div>
        <SelectList class="overflow-y-auto outline-none" :class="[layout.list, { 'overscroll-contain': search }]">
          <component v-for="run in runs" :key="run.items[0].value" :is="run.group ? SelectGroup : 'div'">
            <SelectGroupLabel v-if="run.group" data-glass-reveal
              :style="{ '--glass-i': revealIndex(run.from), '--glass-base': 0.7 }"
              class="font-semibold opacity-70" :class="layout.group">{{ run.group }}</SelectGroupLabel>
            <template v-if="!search && !compact && !$slots.option && !run.group">
              <PlainOption v-for="(option, index) in prepared && canPrepare ? run.items.slice(0, prepared) : run.items" :key="option.value" :option="option" :index="run.from + index" :row-class="rowClass" />
            </template>
            <template v-else>
              <SelectItem v-for="(option, index) in run.items" :key="option.value" :value="option.value" v-slot="{ state }"
                :label="$slots.option && search ? undefined : option.label" :disabled="option.disabled"
                :aria-label="$slots.option ? option.label : undefined"
                :style="{ '--glass-i': revealIndex(run.from + index) }"
                :class="[optionStyle, layout.row, $slots.option ? layout.rich : layout.item]">
                <slot v-if="$slots.option" name="option" :option="option" :index="run.from + index" :selected="isSelected(option.value, state)" :query="query" />
                <span v-else-if="search && query" class="min-w-0 truncate">
                  <span v-for="(part, i) in segments(option.label)" :key="i" :class="{ 'opacity-60': !part.match }">{{ part.text }}</span>
                </span>
                <span v-else class="min-w-0 truncate">{{ option.label }}</span>
                <svg v-if="(compact || search) && isSelected(option.value, state)" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" :class="layout.icon"><path d="m5 12 4 4L19 6" /></svg>
              </SelectItem>
            </template>
          </component>
        </SelectList>
        <SelectEmpty v-if="search" data-glass-reveal style="--glass-base: 0.7"
          class="text-center opacity-70" :class="layout.empty">
          <slot name="empty" :query="query">{{ empty ?? 'No results' }}</slot>
        </SelectEmpty>
      </div>
    </SelectContent>
  </Select>
</template>
