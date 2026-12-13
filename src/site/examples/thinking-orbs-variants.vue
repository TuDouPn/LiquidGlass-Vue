<script setup lang="ts">
import { t } from '../locale'
import { GlassThinkingOrbs } from '../../components'
</script>

<template>
  <div style="display: grid; justify-items: center; gap: 28px">
    <GlassThinkingOrbs state="searching" :size="72" color="#5485fa" />
    <GlassThinkingOrbs state="listening" :size="20" :label="t('正在聆听…', 'Listening…')" />
    <GlassThinkingOrbs state="working" :size="36" :speed="1.25" :label="t('运行工具…', 'Running tools…')" />
  </div>
</template>
