<script setup lang="ts">
import { onMounted, shallowRef, watch } from 'vue'
import { installPopupStyles, type GlassPopup } from './popup'

const props = defineProps<{ popup: GlassPopup }>()
const canvas = shallowRef<HTMLCanvasElement>()
onMounted(installPopupStyles)
watch(() => [canvas.value, props.popup] as const, ([element, popup], _, cleanup) => {
  if (element) cleanup(popup.setTrigger(element))
}, { flush: 'post' })
</script>

<template>
  <canvas ref="canvas" aria-hidden="true" style="position:absolute;z-index:-1;max-width:none;pointer-events:none;width:0;height:0" />
</template>
