<script setup lang="ts">
import { GlassButton } from '../../components'
import { ref } from 'vue'
import { Pause, Play } from 'lucide-vue-next'
const playing = ref(false)
</script>

<template>
  <GlassButton size="xl" icon-position="start" :aria-pressed="playing" @click="playing = !playing">
    <template #icon><component :is="playing ? Pause : Play" aria-hidden="true" /></template>
    {{ playing ? '暂停' : '播放' }}
  </GlassButton>
</template>
