<script setup lang="ts">
import type { DateInputSegmentData } from '@ui-sdk/vue/date-input'
import { watch } from 'vue'
import { DATE_REEL, syncReelValues, type Reels } from './date-reel'

const props = defineProps<{ reels: Reels; segments: DateInputSegmentData[]; height: number }>()
const emit = defineEmits<{ segments: [segments: DateInputSegmentData[]] }>()
watch(() => props.segments, segments => {
  emit('segments', segments)
  if (typeof window !== 'undefined') syncReelValues(props.reels, segments.filter(segment => segment.editable))
}, { flush: 'post', immediate: true })
</script>

<template>
  <div aria-hidden="true" class="pointer-events-none absolute inset-x-0 z-[1] rounded-xl bg-black/[0.05] dark:bg-white/[0.1]"
    :style="{ top: (height / 2 - DATE_REEL.row / 2) + 'px', height: DATE_REEL.row + 'px' }" />
  <slot />
</template>
