<script setup lang="ts">
import { inject } from 'vue'
import GlassReveal from './GlassReveal.vue'
import { toastReaching } from './toast-context'

defineProps<{ word: string; at: 'rest' | 'reach' }>()
// The label changes inside the face so GlassSwap preserves the hovered element.
const reaching = inject(toastReaching)
</script>

<template>
  <GlassReveal :word="word" :shown="Boolean(reaching) === (at === 'reach')"><slot /></GlassReveal>
</template>
