<script setup lang="ts">
import type { GlassSurface } from './upstream/glass-surface'
// Liquid Glass UI, MIT. Based on upstream glass-select.tsx at 476bd84.
import { computed, ref } from 'vue'
import { matchRanges, matchSegments } from '@ui-sdk/vue/text-match'
import { SelectInput, SelectEmpty, SelectGroup, SelectGroupLabel, Select, SelectContent, SelectItem, SelectLabel, SelectList, SelectTrigger, SelectValue } from '@ui-sdk/vue/select'
import GlassPopupAnchor from './upstream/GlassPopupAnchor.vue'
import GlassPopupSurface from './upstream/GlassPopupSurface.vue'
import type { GlassTempo } from './upstream/engine'
import { useGlassPopup } from './upstream/popup'

const props = defineProps<{
  surface?: GlassSurface
  label: string; options: { value: string; label: string; group?: string; disabled?: boolean }[]; search?: string; empty?: string; placeholder?: string;
  name?: string; disabled?: boolean; required?: boolean; tempo?: GlassTempo; compact?: boolean;
}>()
const runs = computed(() => {
  const rows: { group?: string; from: number; items: typeof props.options }[] = []
  props.options.forEach((item, index) => {
    const last = rows.at(-1)
    if (last && last.group === item.group) last.items.push(item)
    else rows.push({ group: item.group, from: index, items: [item] })
  })
  return rows
})
const groups = computed(() => new Map(props.options.map(item => [item.value, item.group])))
// Keep the SDK in charge of filtering and selection. Mirror the query only for highlighting.
const query = ref('')
function matches(item: { value: string; label?: string }, typed: string) {
  return !typed.trim() || matchRanges(item.label ?? item.value, typed, 'contains').length > 0
    || matchRanges(groups.value.get(item.value) ?? '', typed, 'contains').length > 0
}
function segments(label: string) {
  const ranges = matchRanges(label, query.value, 'contains')
  return ranges.length ? matchSegments(label, ranges) : [{ text: label, match: true }]
}
// The SDK prepares the list on hover or focus. On touch, pointerenter comes
// immediately before pointerdown. Let focus/tap mount it after press feedback.
function deferTouchHover(event: PointerEvent) {
  if (event.pointerType === 'touch' && event.target instanceof Element && event.target.matches('[data-slot="select-trigger"]')) {
    event.stopPropagation()
  }
}
const model = defineModel<string | null>({ required: true })
const popup = useGlassPopup(() => ({
  surface: props.surface,
  matchWidth: !props.compact,
  tempo: props.tempo,
}))
</script>

<template>
  <Select :filter="search ? matches : undefined" :value="model" :items="compact ? options : undefined" :placeholder="placeholder" :disabled="disabled" :name="name" :required="required"
    @query-change="query = $event" @value-change="model = typeof $event === 'string' ? $event : null">
    <div @pointerenter.capture="deferTouchHover" class="flex max-w-full flex-col" :class="compact ? 'items-start' : 'w-64 gap-2'">
      <SelectLabel :class="compact ? 'sr-only' : 'text-sm font-medium text-neutral-900 dark:text-white'">{{ label }}</SelectLabel>
      <SelectTrigger data-glass-host=""
        class="glass-native relative flex h-12 cursor-pointer items-center rounded-full border border-black/10 bg-white/60 text-[15px] font-medium text-neutral-900 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
        :class="compact ? 'justify-center gap-1.5 px-3' : 'w-full justify-between pr-4 pl-5'">
        <GlassPopupAnchor :popup="popup" />
        <SelectValue class="min-w-0 truncate" :class="{ 'sr-only': $slots.trigger }" />
        <slot name="trigger">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0 opacity-60"><path d="m6 9 6 6 6-6" /></svg>
        </slot>
      </SelectTrigger>
    </div>
    <SelectContent data-glass-popup="" data-glass-skip="" :side-offset="12"
      class="rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
      :class="{ 'min-w-36': compact }">
      <GlassPopupSurface :popup="popup" />
      <!-- Move and fade the search field, results and empty state as one panel. -->
      <div :data-glass-list="search ? '' : undefined">
        <div v-if="search" data-glass-item class="m-1 flex items-center gap-2 rounded-2xl bg-current/5 px-3 focus-within:ring-1 focus-within:ring-[#3291FF]">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="shrink-0 opacity-60">
            <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
          </svg>
          <SelectInput :aria-label="search" :placeholder="search" autocomplete="off" autocorrect="off" :spellcheck="false"
            class="glass-native h-10 min-w-0 flex-1 text-base outline-none! placeholder:text-current/60" />
        </div>
        <SelectList class="max-h-72 overflow-y-auto rounded-[18px] outline-none" :class="{ 'overscroll-contain': search }">
          <component v-for="run in runs" :key="run.items[0].value" :is="run.group ? SelectGroup : 'div'">
            <SelectGroupLabel v-if="run.group" data-glass-reveal
              :style="{ '--glass-i': run.from + Number(!!search), '--glass-base': 0.7 }"
              class="px-3.5 pt-2 pb-1 text-xs font-semibold opacity-70">{{ run.group }}</SelectGroupLabel>
            <SelectItem v-for="(option, index) in run.items" :key="option.value" :value="option.value" :label="option.label" :disabled="option.disabled"
              :style="{ '--glass-i': run.from + index + Number(!!search) }"
              class="relative flex h-10 cursor-pointer items-center justify-between gap-2 rounded-2xl px-3.5 font-medium outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-black/8 data-[selected]:font-semibold dark:data-[highlighted]:bg-white/12">
              <span v-if="search && query" class="min-w-0 truncate">
                <span v-for="(part, i) in segments(option.label)" :key="i" :class="{ 'opacity-60': !part.match }">{{ part.text }}</span>
              </span>
              <span v-else class="min-w-0 truncate">{{ option.label }}</span>
              <svg v-if="(compact || search) && model === option.value" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0"><path d="m5 12 4 4L19 6" /></svg>
            </SelectItem>
          </component>
        </SelectList>
        <SelectEmpty v-if="search" data-glass-reveal style="--glass-base: 0.7"
          class="text-center text-sm opacity-70 not-empty:p-4">{{ empty ?? 'No results' }}</SelectEmpty>
      </div>
    </SelectContent>
  </Select>
</template>
