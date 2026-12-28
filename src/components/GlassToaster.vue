<script setup lang="ts">
// Liquid Glass UI, MIT. Original notification stack around the Vue SDK ToastRegion.
import { ToastRegion, toast, type Toaster, type ToastContent } from '@ui-sdk/vue/toast'
import { computed, ref, shallowRef, watch } from 'vue'
import GlassToastItem from './upstream/GlassToastItem.vue'
import GlassToastHead from './upstream/GlassToastHead.vue'
import { BLUR, DARK, GAP, HEAD, OPTICS, ROW, TINT } from './upstream/toast-motion'
import { panelOptics, panelTintStyle, type GlassOptics } from './upstream/layer'
import { PANEL_DARK, usePanelDark } from './upstream/glass-surface'

export interface GlassToastLabels {
  region?: string
  close?: string
  less?: string
  clear?: string
}

const props = withDefaults(defineProps<{
  gather?: boolean; side?: 'top' | 'bottom'; align?: 'start' | 'center' | 'end'; offset?: number;
  title?: string; labels?: GlassToastLabels; expanded?: boolean;
  ariaLabel?: string; shortcut?: string | null; pendingAnnouncement?: string
  tint?: number; blur?: number; optics?: GlassOptics; toaster?: Toaster<ToastContent>; maxVisible?: number;
}>(), { gather: true, side: 'top', align: 'end', offset: 16, blur: BLUR })
const listed = ref(false)
const count = ref(0)
const staying = ref(0)
const region = shallowRef<HTMLElement>()
const kept = ref(false)
const open = computed(() => props.expanded || (listed.value && count.value > 1))
const head = computed(() => open.value && count.value > 1)
const headed = computed(() => head.value && staying.value > 1)
const held = { stack: 0, count: 1 }
let down = { x: 0, y: 0 }

watch(region, (element, _, cleanup) => {
  const list = element?.querySelector('[data-slot="toast-list"]')
  if (!element || !list) return
  const read = () => {
    const stay = list.querySelectorAll(':scope > :not([data-ending-style])').length
    // If another notification arrives while a toast has focus, keep that
    // toast reachable instead of hiding the focused row behind the new one.
    if (stay > staying.value && stay > 1 && list.contains(element.ownerDocument.activeElement)) listed.value = true
    count.value = list.children.length
    staying.value = stay
    const stack = parseFloat(element.style.getPropertyValue('--toast-stack-height'))
    if (stay > 1 && stack > 0 && Number(element.style.getPropertyValue('--toast-count')) === stay) {
      held.stack = stack
      held.count = stay
    }
  }
  read()
  const observer = new MutationObserver(read)
  observer.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-ending-style'] })
  observer.observe(element, { attributes: true, attributeFilter: ['style'] })
  cleanup(() => observer.disconnect())
}, { flush: 'post' })

watch(count, (count, _, cleanup) => {
  if (count > 1) { kept.value = true; return }
  listed.value = false
  const timer = setTimeout(() => { kept.value = false }, 320)
  cleanup(() => clearTimeout(timer))
})

const panel = usePanelDark()
const glass = computed(() => panelOptics(OPTICS, {
  ...DARK, tintColor: panel.value.color, tint: props.tint,
}, props.optics))
const lift = computed(() => props.side === 'bottom'
  ? headed.value
    ? `calc(-1 * (var(--toast-stack-height, 0px) + (var(--toast-count, 1) - 1) * ${GAP}px + ${HEAD - ROW}px))`
    : -(held.stack + (held.count - 1) * GAP + HEAD - ROW) + 'px'
  : undefined)
const place = computed(() => {
  const edge = Math.max(0, props.offset) + 'px'
  return {
    inset: 'auto',
    [props.side]: props.side === 'top' ? `calc(env(safe-area-inset-top, 0px) + ${edge})` : `calc(var(--keyboard-inset, 0px) + env(safe-area-inset-bottom, 0px) + ${edge})`,
    ...(props.align === 'center' ? { left: '50%', translate: '-50% 0' } : props.align === 'start' ? { insetInlineStart: `calc(env(safe-area-inset-left, 0px) + ${edge})` } : { insetInlineEnd: `calc(env(safe-area-inset-right, 0px) + ${edge})` }),
    '--glass-toast-gap': GAP + 'px', '--glass-toast-open': Number(open.value), '--glass-toast-head': head.value ? HEAD + 'px' : '0px',
    '--glass-toast-behind': open.value ? 'visible' : 'hidden',
    '--glass-toast-tint': Math.min(1, Math.max(0, props.tint ?? TINT)) * 100 + '%',
    '--glass-toast-blur': Math.max(0, props.blur) + 'px',
  }
})

function press(event: MouseEvent) {
  if (open.value || count.value < 2 || (event.target as Element).closest('button, a, input, textarea, select')) return
  if (Math.hypot(event.clientX - down.x, event.clientY - down.y) <= 6) listed.value = true
}
function focus(event: FocusEvent) {
  if (!open.value && count.value > 1 && (event.target as HTMLElement).matches(':focus-visible')) listed.value = true
}
function expand(event: KeyboardEvent) {
  if (open.value || count.value < 2 || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
  if ((event.key === 'Enter' || event.key === ' ') && (event.target as HTMLElement).matches('[data-glass-toast][data-front]')) {
    event.preventDefault()
    listed.value = true
  }
}
function leaveHead(clear: boolean) {
  const host = region.value
  // The teleported header becomes inert on collapse. Put focus on the newest
  // toast first so the SDK can return it to the invoker on dismissal.
  if (host?.contains(host.ownerDocument.activeElement)) {
    host.querySelector<HTMLElement>('[data-glass-toast][data-front]:not([data-ending-style])')?.focus({ preventScroll: true })
  }
  if (clear) (props.toaster ?? toast).dismiss()
  else listed.value = false
}
</script>

<template>
  <ToastRegion data-glass-skip="" :data-listed="open ? '' : undefined" :toaster="toaster" :side="side" :align="align"
    :aria-label="ariaLabel?.trim() || labels?.region?.trim() || title?.trim() || '通知'"
    :shortcut="shortcut" :pending-announcement="pendingAnnouncement ?? '正在处理'" @keydown="expand"
    :max-visible="maxVisible" :expanded="open" :style="place" @pointerdown="down = { x: $event.clientX, y: $event.clientY }" @click="press" @focusin="focus"
    class="group/toaster m-0 h-(--toast-front-height) [contain:layout] [-webkit-tap-highlight-color:transparent] [interpolate-size:numeric-only] w-[min(22.5rem,calc(100vw-2rem))] overflow-visible border-0 bg-transparent p-0 text-inherit data-[listed]:h-[calc(var(--toast-stack-height)+(var(--toast-count)-1)*var(--glass-toast-gap)+var(--glass-toast-head))]">
    <template #default="{ toast: data, item }">
      <GlassToastItem :data="data" :side="side" :gather="gather" :tint="tint ?? TINT" :blur="blur" :optics="glass"
        :close-label="labels?.close?.trim() || '关闭通知'" :inert="!open && item.index > 0"
        :style="panel === PANEL_DARK.controls ? panelTintStyle(glass) : undefined"
        :data-glass-panel-gray="panel === PANEL_DARK.controls ? '' : undefined" @seen="region = $event">
        <template v-if="$slots.default" #default><slot :toast="data" :item="item" /></template>
      </GlassToastItem>
    </template>
  </ToastRegion>
  <Teleport v-if="region && (count > 1 || kept)" :to="region">
    <GlassToastHead :shown="headed" :side="side" :lift="lift" :title="title" :blur="blur"
      :less="expanded ? undefined : labels?.less?.trim() || '收起'" :clear="labels?.clear?.trim() || '清空'"
      @less="leaveHead(false)" @clear="leaveHead(true)" />
  </Teleport>
</template>
