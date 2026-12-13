<script setup lang="ts">
// Liquid Glass UI, MIT. Original error pill curves from glass-input.tsx.
import { onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { INPUT_ERROR, now, reduced, springCurve } from './input-motion'

const props = defineProps<{ content: string; leaving: boolean }>()
const emit = defineEmits<{ gone: [] }>()
const element = shallowRef<HTMLSpanElement>()
let arrival: Animation | undefined
onMounted(() => {
  const node = element.value
  if (!node) return
  const { from, spring } = INPUT_ERROR
  const curve = springCurve(spring)
  arrival = reduced()
    ? node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' })
    : now(node.animate([
      { opacity: 0, transform: `translateY(${from.y}px) scale(${from.scale})`, filter: `blur(${from.blur}px)` },
      { opacity: 1, transform: 'translateY(0px) scale(1)', filter: 'blur(0px)' },
    ], { duration: curve.ms, easing: curve.easing }))
})
onUnmounted(() => arrival?.cancel())

watch(() => props.leaving, (leaving, _, cleanup) => {
  const node = element.value
  if (!leaving || !node) return
  const { leave } = INPUT_ERROR
  if (arrival && arrival.playState !== 'finished') arrival.commitStyles()
  arrival?.cancel()
  const out = reduced()
    ? node.animate([{ opacity: 0 }], { duration: 150, easing: 'ease-out', fill: 'forwards' })
    : now(node.animate([{ opacity: 0, transform: `translateY(${leave.y}px) scale(${leave.scale})`, filter: `blur(${leave.blur}px)` }],
      { duration: leave.ms, easing: leave.ease, fill: 'forwards' }))
  out.onfinish = () => emit('gone')
  cleanup(() => out.cancel())
}, { flush: 'post' })
</script>
<template>
  <span ref="element" class="[grid-area:1/1] rounded-full bg-[#CE2C3C1F] px-3.5 py-1.5 text-sm leading-5 tracking-[0.02em] whitespace-nowrap text-[#A12D39] backdrop-blur-[3px] dark:bg-[#FF5C6C29] dark:text-[#FFA3AC]">{{ content }}</span>
</template>
