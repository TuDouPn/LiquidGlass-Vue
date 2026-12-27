<script setup lang="ts">
// Liquid Glass UI, MIT. Original toast glass, arrival and exit at 476bd84.
import { Toast, ToastAction, ToastClose, ToastDescription, ToastTitle, type ToastData, type ToastContent } from '@ui-sdk/vue/toast'
import { ref, shallowRef, watch } from 'vue'
import GlassLayer from './GlassLayer.vue'
import { followGlass, type GlassOptics } from './layer'
import { GATHER, canGather, gatherPage } from './glass-gather'
import { ARRIVE, LEAVE, LEAD, HEAD, SLACK, PLACE, FROM_TOP, FROM_BOTTOM, MOTION, FALLBACK, BUTTON, springEasing } from './toast-motion'

const props = defineProps<{ data: ToastData<ToastContent>; closeLabel: string; side: 'top' | 'bottom'; gather: boolean; tint: number; blur: number; optics: GlassOptics }>()
const emit = defineEmits<{ seen: [region: HTMLElement] }>()
const inner = shallowRef<HTMLDivElement>()
const arriving = ref(true)
function followToast(host: HTMLElement) {
  followGlass(host.closest('[data-slot="toast-region"]') ?? host)
}

watch(inner, (element, _, cleanup) => {
  const host = element?.parentElement
    if (!host) return
    followToast(host)
    // Whatever moves a toast (a transition of the stack, a swipe under the pointer) has its glass follow.
    const follow = () => followToast(host)
    const drag = (event: PointerEvent) => event.buttons && followToast(host)
    host.addEventListener('transitionrun', follow)
    host.addEventListener('pointerdown', follow)
    host.addEventListener('pointermove', drag)
    // A toast on its way out stays where it was. Its place is remembered a frame after UI SDK
    // writes it, and only while it stays: dismissed with every other toast, each is first made
    // the front one and then sent off, all before that frame, so what is remembered is where it
    // stood. As it begins to leave, that place is written over the one it was handed.
    // (At the bottom a toast stands on the ones after it, so it keeps the stack's count and height too.)
    const region = host.closest<HTMLElement>('[data-slot="toast-region"]')
    let stood = { index: '', offset: '', count: '', stack: '' }
    let frame = 0
    const remember = () => {
      frame = 0
      if (host.hasAttribute('data-ending-style')) return
      stood = { index: host.style.getPropertyValue('--toast-index'), offset: host.style.getPropertyValue('--toast-offset'), count: region?.style.getPropertyValue('--toast-count') ?? '', stack: region?.style.getPropertyValue('--toast-stack-height') ?? '' }
    }
    const watch = new MutationObserver(() => {
      if (!host.hasAttribute('data-ending-style')) return void (frame ||= requestAnimationFrame(remember))
      if (!stood.index || host.style.getPropertyValue('--glass-toast-index')) return
      host.style.setProperty('--glass-toast-index', stood.index)
      host.style.setProperty('--glass-toast-offset', stood.offset || '0px')
      if (stood.count) host.style.setProperty('--glass-toast-count', stood.count)
      if (stood.stack) host.style.setProperty('--glass-toast-stack', stood.stack)
    })
    watch.observe(host, { attributes: true, attributeFilter: ['style', 'data-ending-style'] })
    if (region) watch.observe(region, { attributes: true, attributeFilter: ['style'] })
    remember()
    // The newest toast is met by the page: it leans in towards the middle of where the toast
    // will stand (its place in the region, whatever size it has while it grows). Only a toast
    // that has come to stay: when every toast is dismissed at once, those that were waiting for
    // room are shown and taken away again within a few milliseconds, and the page would lean in
    // and ripple for toasts nobody sees. So the lean begins LEAD ms after the toast is shown, if
    // it is still there, and the toast waits that much longer to come up.
    if (region) emit('seen', region)
    const { gather, side } = props
    const met = gather && !!region && host.hasAttribute('data-front') && !host.hasAttribute('data-ending-style') && canGather()
    const begin = window.setTimeout(() => {
      if (!met || !region || !host.isConnected || host.hasAttribute('data-ending-style')) return
      const box = region.getBoundingClientRect()
      const height = host.offsetHeight
      // At the bottom the newest stands on the toasts behind it: under the header of a list, 10 px over each in a pile.
      const behind = Math.max(0, (Number(region.style.getPropertyValue('--toast-count')) || 1) - 1)
      const y = side === 'top' ? box.top + height / 2 : region.hasAttribute('data-listed') ? box.top + HEAD + height / 2 : box.bottom - behind * 10 - height / 2
      gatherPage({ x: box.left + box.width / 2, y }, { skip: (el) => el === region, haze: ARRIVE.haze })
    }, LEAD)
    // With the page leaning in, the toast waits for it; otherwise it comes at once.
    const wait = met ? LEAD + Math.round(GATHER.in * ARRIVE.wait) : 0
    const spring = springEasing(ARRIVE)
    host.style.setProperty('--glass-toast-wait', `${wait}ms`)
    host.style.setProperty('--glass-toast-from', String(ARRIVE.from))
    host.style.setProperty('--glass-toast-time', `${spring.time.toFixed(3)}s`)
    host.style.setProperty('--glass-toast-spring', spring.easing)
    // How it will go, when it does.
    host.style.setProperty('--glass-toast-leave', `${LEAVE.time}s`)
    host.style.setProperty('--glass-toast-leave-blur', `${LEAVE.blur}px`)
    host.style.setProperty('--glass-toast-leave-scale', String(LEAVE.scale))
    // It counts as arriving for its wait and its spring.
    const timer = window.setTimeout(() => { arriving.value = false }, wait + spring.time * 1000 + 50)
    cleanup(() => {
      clearTimeout(timer)
      clearTimeout(begin)
      cancelAnimationFrame(frame)
      watch.disconnect()
      host.removeEventListener('transitionrun', follow)
      host.removeEventListener('pointerdown', follow)
      host.removeEventListener('pointermove', drag)
    })
}, { flush: 'post' })
const stroke = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
</script>

<template>
  <Toast data-glass-host="" data-glass-toast="" :data-arriving="arriving ? '' : undefined"
    class="group/toast rounded-[22px] text-sm select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]"
    :class="[side === 'top' ? FROM_TOP : FROM_BOTTOM, PLACE, MOTION, FALLBACK]">
    <GlassLayer material="clear" dark-surface="liquid" :tint="tint" :blur="blur" :swell="false" :slack="SLACK" :optics="optics" />
    <span aria-hidden="true" class="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[0_10px_30px_rgb(0_0_0/0.1)]" :style="{ zIndex: -2 }" />
    <div ref="inner" class="flex h-full items-center gap-3 overflow-hidden rounded-[inherit] py-3 pr-3 pl-4 transition-opacity duration-200 group-[:not([data-front])]/toast:opacity-(--glass-toast-open) group-[:not([data-front])]/toast:[transition-delay:calc((1-var(--glass-toast-open))*300ms)] motion-safe:group-data-[ending-style]/toast:[filter:blur(var(--glass-toast-leave-blur,10px))] motion-safe:group-data-[ending-style]/toast:[transition:filter_var(--glass-toast-leave,.15s)_linear(0.2,0.55,0.8,0.93,1)]">
      <svg v-if="data.type === 'success'" v-bind="stroke" class="size-5 shrink-0"><circle cx="12" cy="12" r="9" opacity=".35" /><path data-glass-draw="" d="M8 12.5l2.75 2.75L16 9.5" /></svg>
      <svg v-else-if="data.type === 'info'" v-bind="stroke" class="size-5 shrink-0"><circle cx="12" cy="12" r="9" opacity=".35" /><path d="M12 11v5.5M12 7.75v.01" /></svg>
      <svg v-else-if="data.type === 'warning'" v-bind="stroke" class="size-5 shrink-0"><path d="M12 4.5l8.5 14.5h-17z" opacity=".35" /><path d="M12 10.5v3.75M12 16.9v.01" /></svg>
      <svg v-else-if="data.type === 'error'" v-bind="stroke" class="size-5 shrink-0"><circle cx="12" cy="12" r="9" opacity=".35" /><path d="M9 9l6 6M15 9l-6 6" /></svg>
      <svg v-else-if="data.type === 'loading'" v-bind="stroke" data-glass-spin="" class="size-5 shrink-0"><circle cx="12" cy="12" r="9" opacity=".2" /><path d="M21 12a9 9 0 0 0-9-9" /></svg>
      <slot>
        <div class="flex min-w-0 flex-1 flex-col gap-0.5 py-0.5 transition-opacity">
          <ToastTitle class="leading-snug font-semibold" /><ToastDescription class="leading-snug opacity-70" />
        </div>
        <ToastClose v-if="data.cancel" data-glass-pick="" :action="data.cancel.onCancel"
          class="glass-native -mx-1.5 px-2.5 opacity-70 hover:opacity-100" :class="BUTTON">{{ data.cancel.label }}</ToastClose>
        <ToastAction data-glass-pick="" class="glass-native bg-current/10 hover:bg-current/15" :class="BUTTON" />
      </slot>
    </div>
    <ToastClose v-if="data.dismissible !== false" :aria-label="closeLabel"
      class="glass-native absolute -top-1.5 -left-1.5 z-[1] grid size-5.5 cursor-pointer place-items-center rounded-full bg-white text-neutral-600 opacity-0 shadow-[0_0_0_0.5px_rgb(0_0_0/0.12),0_2px_6px_rgb(0_0_0/0.12)] transition-[opacity,scale] duration-150 group-hover/toast:opacity-100 group-focus-visible/toast:opacity-100 group-has-[:focus-visible]/toast:opacity-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.92] motion-reduce:active:scale-100 group-[:not([data-front])]/toast:[visibility:var(--glass-toast-behind)] group-data-[ending-style]/toast:invisible! group-data-[glass-tone=dark]/toast:bg-neutral-800 group-data-[glass-tone=dark]/toast:text-neutral-300 group-data-[glass-tone=dark]/toast:shadow-[0_0_0_0.5px_rgb(255_255_255/0.2),0_2px_6px_rgb(0_0_0/0.3)] group-data-[glass-tone=dark]/toast:hover:text-white [@media(hover:none)]:opacity-100">
      <svg v-bind="stroke" stroke-width="2.75" class="pointer-events-none size-2.5"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </ToastClose>
  </Toast>
</template>
