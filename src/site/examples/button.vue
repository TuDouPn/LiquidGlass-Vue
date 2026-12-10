<script setup lang="ts">
import { t } from '../locale'
import { GlassButton } from '../../components'
import { ref } from 'vue'
import { Pause, Play } from 'lucide-vue-next'
const playing = ref(false)
</script>

<template>
  <GlassButton size="xl" icon-position="start" :aria-pressed="playing" @click="playing = !playing">
    <template #icon><component :is="playing ? Pause : Play" aria-hidden="true" /></template>
    {{ playing ? t('暂停', 'Pause') : t('播放', 'Play') }}
  </GlassButton>
</template>
