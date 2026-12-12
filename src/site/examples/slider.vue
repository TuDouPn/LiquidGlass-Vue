<script setup lang="ts">
import { t } from '../locale'
import { GlassSlider } from '../../components'
import { ref } from 'vue'
const brightness = ref(40)
</script>

<template>
  <div class="w-full max-w-xs"><GlassSlider v-model="brightness" :label="t('亮度', 'Brightness')" roll-value /></div>
</template>
