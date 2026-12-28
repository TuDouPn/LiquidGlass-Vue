<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import type { GlassPopup } from './popup'

const props = defineProps<{ popup: GlassPopup }>()
const canvas = shallowRef<HTMLCanvasElement>()
const hold = shallowRef<HTMLSpanElement>()
const shadow = shallowRef<HTMLSpanElement>()
watch(() => [canvas.value, hold.value, shadow.value, props.popup] as const, ([element, hold, shadow, popup], _, cleanup) => {
  if (element && hold && shadow) cleanup(popup.setPanel(element, hold, shadow))
}, { flush: 'post' })
</script>

<template>
  <canvas ref="canvas" width="0" height="0" aria-hidden="true" style="position:absolute;z-index:-1;max-width:none;pointer-events:none;width:0;height:0" />
  <span ref="hold" aria-hidden="true" data-glass-hold="" />
  <span ref="shadow" aria-hidden="true" data-glass-card-shadow="" />
</template>
