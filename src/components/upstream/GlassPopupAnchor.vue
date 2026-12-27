<script setup lang="ts">
import { onMounted, shallowRef, watch } from 'vue'
import { installPopupStyles, type GlassPopup } from './popup'

const props = defineProps<{ popup: GlassPopup; menuRows?: number }>()
const canvas = shallowRef<HTMLCanvasElement>()
onMounted(installPopupStyles)
watch(() => [canvas.value, props.popup] as const, ([element, popup], _, cleanup) => {
  // A subsequent item count change must not detach an open panel.
  if (element) cleanup(popup.setTrigger(element, props.menuRows))
}, { flush: 'post' })
</script>

<template>
  <canvas ref="canvas" width="0" height="0" aria-hidden="true" style="position:absolute;z-index:-1;max-width:none;pointer-events:none;width:0;height:0" />
</template>
