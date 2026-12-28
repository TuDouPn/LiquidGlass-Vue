<script setup lang="ts">
// Liquid Glass UI, MIT. Native Vue composition around the upstream pill and tile motion.
import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger, createAccordionController } from '@ui-sdk/vue/accordion'
import { computed, nextTick, shallowRef, watch } from 'vue'
import GlassButton from './GlassButton.vue'
import GlassLayer from './upstream/GlassLayer.vue'
import { panelTintStyle, useGlassTempo, type GlassOptics } from './upstream/layer'
import { PANEL_DARK, usePanelDark } from './upstream/glass-surface'
import type { GlassTempo } from './upstream/engine'
import {
  STIFFNESS, DAMPING, TILES_QUICK, TINT, BLUR, OPTICS, DARK, SLACK, TILES, ROOM, PILLS,
  TILE, FALLBACK, ANSWER, PILL, FROST, HEADING, LABEL, LABEL_QUICK, CARD, CARD_QUICK,
  CONTENT, CONTENT_QUICK, CONTROL, bindTiles, bindPills, type Entry,
} from './upstream/accordion-motion'

export interface GlassAccordionLabels {
  previous?: string
  next?: string
  close?: string
}

const props = withDefaults(defineProps<{
  items: { value: string; title: string; content: string; disabled?: boolean }[]; multiple?: boolean;
  labels?: GlassAccordionLabels
  variant?: 'pills' | 'tiles'; bounce?: boolean; tint?: number; blur?: number; optics?: GlassOptics; tempo?: GlassTempo;
}>(), { variant: 'pills', bounce: true, blur: BLUR })
const model = defineModel<string[]>({ default: () => [] })
const root = shallowRef<HTMLElement>()
const itemList = shallowRef<HTMLElement>()
const entries = shallowRef<Entry[]>([])
const tempo = useGlassTempo(() => props.tempo)
const quick = computed(() => tempo() === 'quick')
const controller = createAccordionController()
const tiles = computed(() => props.variant === 'tiles')
const controls = computed(() => [
  { label: props.labels?.previous?.trim() || '上一项', icon: '↑', offset: -1 as const },
  { label: props.labels?.next?.trim() || '下一项', icon: '↓', offset: 1 as const },
])
const panel = usePanelDark()
const glass = computed(() => ({
  ...OPTICS, ...props.optics,
  dark: {
    ...DARK,
    ...(props.optics?.borderColor ? { borderColor: props.optics.borderColor } : null),
    ...(props.optics?.borderAlpha !== undefined ? { borderAlpha: props.optics.borderAlpha } : null),
    ...props.optics?.dark,
    tintColor: props.optics?.dark?.tintColor ?? panel.value.color,
    tint: props.optics?.dark?.tint ?? props.tint,
  },
}))
const look = computed(() => ({
  '--glass-accordion-tint': Math.min(1, Math.max(0, props.tint ?? TINT)) * 100 + '%',
  ...(panel.value === PANEL_DARK.controls && panelTintStyle(glass.value)),
  '--glass-accordion-blur': Math.max(0, props.blur) + 'px',
}))
watch([root, itemList, tiles], ([host, list, isTiles], _, cleanup) => {
  const element = isTiles ? list : host?.querySelector<HTMLElement>('[data-accordion-root]')
  if (!element) return
  const feel = () => quick.value
    ? { k: TILES_QUICK.stiffness, c: props.bounce ? TILES_QUICK.bounce : TILES_QUICK.flat }
    : { k: STIFFNESS, c: props.bounce ? DAMPING.bounce : DAMPING.flat }
  cleanup(isTiles ? bindTiles(element, feel) : bindPills(element, next => { entries.value = next }, () => quick.value))
}, { flush: 'post' })

function next(offset: -1 | 1) {
  let i = entries.value.findIndex(entry => model.value.includes(entry.value))
  if (i === -1) return
  do { i += offset } while (entries.value[i]?.disabled)
  return entries.value[i]
}
function step(offset: -1 | 1) {
  const entry = next(offset)
  if (!entry || !controller.setValue([entry.value])) return
  // At the boundary the button just pressed becomes disabled. Keep keyboard
  // focus in the accordion instead of letting it fall back to the document.
  void nextTick(() => {
    if (!next(offset) && model.value.includes(entry.value)) focusItem(entry.value)
  })
}
function close(event?: KeyboardEvent) {
  if (tiles.value || !model.value.length || event?.defaultPrevented) return
  const value = model.value[0]
  if (!controller.closeAll()) return
  event?.preventDefault()
  void nextTick(() => {
    if (!model.value.length && root.value) controller.focus(value)
  })
}
function focusItem(value: string) {
  const index = props.items.findIndex(item => item.value === value)
  const host = itemList.value?.children[index]
  if (!host) return
  // The open pill's trigger is visually hidden. Its panel takes its place.
  const selector = !tiles.value && model.value.includes(value)
    ? '[data-glass-accordion-panel]' : '[data-slot="accordion-trigger"]'
  host.querySelector<HTMLElement>(selector)?.focus()
}
function navigate(event: KeyboardEvent) {
  const target = event.target
  if (event.defaultPrevented || !(target instanceof HTMLElement) ||
    target.closest('[data-accordion-root]') !== event.currentTarget) return
  if (event.key === 'Escape') return close(event)
  if (!itemList.value || event.altKey || event.ctrlKey || event.metaKey ||
    !target.matches('[data-slot="accordion-trigger"],[data-glass-accordion-panel]')) return
  const direction = event.key === 'ArrowDown' || event.key === 'Home' ? 1
    : event.key === 'ArrowUp' || event.key === 'End' ? -1 : 0
  if (!direction) return
  const host = target.closest('[data-glass-accordion-item]')
  if (!host) return
  const index = Array.from(itemList.value.children).indexOf(host)
  if (index < 0) return
  const items = props.items
  let cursor = event.key === 'Home' ? -1 : event.key === 'End' ? items.length : index
  for (let n = 0; n < items.length; n++) {
    cursor = (cursor + direction + items.length) % items.length
    if (!items[cursor].disabled) {
      event.preventDefault()
      focusItem(items[cursor].value)
      return
    }
  }
}
</script>

<template>
  <div ref="root" class="w-full min-w-0 max-w-lg [overflow-wrap:anywhere]">
    <Accordion v-model="model" :controller="controller" :multiple="multiple" data-accordion-root=""
      :data-glass-accordion="tiles ? undefined : ''" :class="tiles ? 'flex w-full flex-col' : '@container relative isolate w-full'"
      @keydown="navigate">
      <div ref="itemList" :role="tiles ? undefined : 'list'" :class="tiles ? 'contents' : 'flex flex-col items-start gap-3'">
        <AccordionItem v-for="item in items" :key="item.value" :value="item.value" :disabled="item.disabled"
          :data-glass-panel-gray="panel === PANEL_DARK.controls ? '' : undefined"
          :role="tiles ? undefined : 'listitem'" data-glass-host="" :data-glass-accordion-item="tiles ? '' : item.value"
          :class="tiles ? [TILE, FALLBACK] : [PILL, FROST]" :style="look">
          <GlassLayer material="clear" dark-surface="liquid" :tint="tint ?? TINT" :blur="blur" :swell="false" :slack="tiles ? SLACK : ROOM"
            :except="tiles ? TILES : PILLS" :optics="glass" />
          <span aria-hidden="true" class="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[0_1px_2px_rgb(0_0_0/0.05)]" :style="{ zIndex: -2 }" />
          <div data-glass-accordion-clip="" :class="tiles ? 'contents' : 'relative size-full overflow-hidden rounded-[inherit]'">
            <AccordionHeader :data-glass-accordion-heading="tiles ? undefined : ''" :class="tiles ? 'flex' : HEADING">
              <AccordionTrigger class="glass-native motion-reduce:transition-none"
                :class="tiles ? 'group/trigger flex flex-1 cursor-pointer items-start justify-between gap-4 rounded-lg py-2.5 text-left text-base font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] data-[disabled]:cursor-not-allowed data-[disabled]:no-underline data-[disabled]:opacity-40' : quick ? LABEL_QUICK : LABEL">
                <svg v-if="!tiles" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"
                  class="pointer-events-none size-7 shrink-0"><circle cx="12" cy="12" r="10" /><path d="M8 12h8M12 8v8" /></svg>
                {{ item.title }}
                <svg v-if="tiles" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
                  class="pointer-events-none mt-1 size-4 shrink-0 opacity-60 transition-transform duration-200 group-aria-expanded/trigger:rotate-180 motion-reduce:transition-none"><path d="m6 9 6 6 6-6" /></svg>
              </AccordionTrigger>
            </AccordionHeader>
            <AccordionPanel data-glass-accordion-panel="" :tabindex="tiles ? undefined : -1"
              :class="tiles ? ['group/panel overflow-hidden transition-[visibility] data-[closed]:not-[[hidden=until-found]]:invisible motion-reduce:transition-none', quick ? 'duration-400' : 'duration-700'] : quick ? CARD_QUICK : CARD">
              <div :class="tiles ? ['pb-2.5 text-base leading-relaxed text-current/70', ANSWER] : quick ? CONTENT_QUICK : CONTENT">
                <template v-if="!tiles"><strong>{{ item.title }}</strong></template>
                <slot :name="item.value">{{ item.content }}</slot>
              </div>
            </AccordionPanel>
          </div>
        </AccordionItem>
      </div>
      <div v-if="!tiles" class="absolute top-0 right-0 flex flex-col gap-2">
        <span v-for="control in controls" :key="control.offset"
          :data-shown="model.length ? '' : undefined" :class="CONTROL">
          <GlassButton data-glass-accordion-control="" class="w-9 px-0" size="sm" :aria-label="control.label"
            :inert="!model.length" :disabled="!next(control.offset)" @click="step(control.offset)">{{ control.icon }}</GlassButton>
        </span>
        <span :data-shown="model.length ? '' : undefined" :class="CONTROL">
          <GlassButton data-glass-accordion-control="" class="w-9 px-0" size="sm" :aria-label="labels?.close?.trim() || '关闭'" :inert="!model.length" @click="close()">×</GlassButton>
        </span>
      </div>
    </Accordion>
  </div>
</template>
