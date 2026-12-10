<script setup lang="ts">
// Liquid Glass UI, MIT. The two measured reveal motions from glass-layer.tsx at 476bd84.
import { computed, ref, shallowRef, watch } from 'vue'

const props = withDefaults(defineProps<{ word: string; shown: boolean; keep?: boolean }>(), { keep: false })
const text = shallowRef<HTMLSpanElement>()
const mark = shallowRef<HTMLSpanElement>()
const wide = ref<{ word: number; icon: number }>()
const open = computed(() => 'max(var(--glass-open, 0), ' + Number(props.shown) + ')')
const reveal = 'duration-[320ms] ease-[cubic-bezier(0.4,0,0.6,1)] motion-reduce:transition-none'
const fade = 'col-start-1 row-start-1 transition-opacity ' + reveal
watch([text, mark, () => props.keep], ([a, b], _, cleanup) => {
  if (!a) return
  const measure = () => {
    const word = parseFloat(getComputedStyle(a).width)
    const icon = b ? parseFloat(getComputedStyle(b).width) : 0
    if (word > 0 && (icon > 0 || !b) && (word !== wide.value?.word || icon !== wide.value.icon)) wide.value = { word, icon }
  }
  measure()
  const observer = new ResizeObserver(measure)
  observer.observe(a)
  if (b) observer.observe(b)
  cleanup(() => observer.disconnect())
}, { flush: 'post' })
</script>

<template>
  <span v-if="keep" class="inline-flex items-center">
    <slot />
    <span :aria-hidden="!shown" class="block overflow-hidden [interpolate-size:numeric-only] transition-[width,opacity]" :class="reveal"
      :style="wide ? { width: 'calc(' + wide.word + 'px * ' + open + ')', opacity: open } : { maxWidth: 'calc(999px * ' + open + ')', opacity: open }">
      <span ref="text" class="block w-max ps-[var(--glass-gap,0.5em)] whitespace-nowrap">{{ word }}</span>
    </span>
  </span>
  <span v-else class="relative grid items-center overflow-hidden [interpolate-size:numeric-only] transition-[width]" :class="reveal"
    :style="{ width: wide ? (shown ? wide.word : wide.icon) + 'px' : undefined }">
    <span :aria-hidden="!shown" class="block" :class="[fade, wide || shown ? '' : 'w-0']" :style="{ opacity: shown ? 1 : 0 }">
      <span ref="text" class="block w-max whitespace-nowrap">{{ word }}</span>
    </span>
    <span ref="mark" :aria-hidden="shown" class="flex w-max items-center justify-self-start" :class="fade" :style="{ opacity: shown ? 0 : 1 }"><slot /></span>
  </span>
</template>
