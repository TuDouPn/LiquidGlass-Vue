<script setup lang="ts">
// Liquid Glass UI, MIT. Progressive frost and expanding list controls.
import { computed, provide, shallowRef, watch } from 'vue'
import GlassButton from '../GlassButton.vue'
import GlassToastFace from './GlassToastFace.vue'
import { toastReaching } from './toast-context'
import { followGlass } from './layer'
import { HAZE, hazeLayers } from './toast-motion'

const props = defineProps<{ shown: boolean; side: 'top' | 'bottom'; lift?: string; title?: string; less?: string; clear: string; blur: number }>()
const emit = defineEmits<{ less: []; clear: [] }>()
const row = shallowRef<HTMLDivElement>()
const cut = shallowRef({ left: 0, right: 0 })
const clearing = shallowRef(false)
provide(toastReaching, clearing)
const reach = Math.max(0, HAZE.x)
const haze = computed(() => hazeLayers(props.blur, cut.value))
const fade = computed(() => 'transition-opacity duration-300 ease-out ' + (props.shown ? 'opacity-100' : 'opacity-0'))
const pill = 'gap-0! transition-[padding] duration-[320ms] ease-[cubic-bezier(0.4,0,0.6,1)] motion-reduce:transition-none'
const icon = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, class: 'pointer-events-none size-3' }

watch(row, (element, _, cleanup) => {
  if (!element) return
  const measure = () => {
    const box = element.getBoundingClientRect()
    cut.value = { left: Math.max(0, Math.ceil(reach - box.left)), right: Math.max(0, Math.ceil(reach - (document.documentElement.clientWidth - box.right))) }
  }
  const follow = () => followGlass(element)
  measure()
  window.addEventListener('resize', measure)
  element.addEventListener('transitionrun', follow)
  cleanup(() => { window.removeEventListener('resize', measure); element.removeEventListener('transitionrun', follow) })
}, { flush: 'post' })
watch(() => props.shown, shown => { if (!shown) clearing.value = false })
</script>

<template>
  <div ref="row" :inert="!shown" class="absolute inset-x-0 h-11 transition-[translate] duration-300 ease-out motion-reduce:transition-none"
    :class="[side === 'top' ? 'top-0' : 'bottom-0', shown ? '' : 'pointer-events-none', !shown && !lift ? 'translate-y-2' : '']"
    :style="lift ? { translate: '0 calc(' + lift + ' + ' + (shown ? 0 : 8) + 'px)' } : undefined">
    <span aria-hidden="true" class="pointer-events-none absolute"
      :style="{ top: -HAZE.top + 'px', bottom: -HAZE.bottom + 'px', left: (cut.left - reach) + 'px', right: (cut.right - reach) + 'px' }">
      <span v-for="(layer, index) in haze" :key="index" class="absolute inset-0" :class="fade"
        :style="{ backdropFilter: layer.blur, WebkitBackdropFilter: layer.blur, maskImage: layer.mask, WebkitMaskImage: layer.mask, maskComposite: 'intersect', WebkitMaskComposite: 'source-in' }" />
    </span>
    <div class="relative flex h-full items-center gap-2 pr-1.5 pl-4 group-has-[[data-glass-toast][data-glass-tone=dark]]/toaster:text-white group-has-[[data-glass-toast][data-glass-tone=light]]/toaster:text-neutral-900" :class="fade">
      <span class="min-w-0 flex-1 truncate text-[15px] font-semibold">{{ title }}</span>
      <GlassButton v-if="less" size="sm" :tint="1" :pull="false" :aria-label="less" @click="emit('less')" :class="[pill, clearing ? 'px-2.5!' : 'px-3.5!']">
        <GlassToastFace :word="less" at="rest"><svg v-bind="icon"><path :d="side === 'top' ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'" /></svg></GlassToastFace>
      </GlassButton>
      <GlassButton size="sm" :tint="1" :pull="false" :aria-label="clear" @click="emit('clear')"
        @pointerenter="clearing = true" @pointerleave="clearing = false" @focus="clearing = ($event.target as HTMLElement).matches(':focus-visible')" @blur="clearing = false"
        :class="[pill, clearing ? 'px-3.5!' : 'px-2.5!']">
        <GlassToastFace :word="clear" at="reach"><svg v-bind="icon"><path d="M6 6l12 12M18 6L6 18" /></svg></GlassToastFace>
      </GlassButton>
    </div>
  </div>
</template>
