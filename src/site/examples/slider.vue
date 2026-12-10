<script setup lang="ts">
import { GlassSlider } from '../../components'
import { ref } from 'vue'
const brightness = ref(40)
</script>

<template>
  <div class="w-full max-w-xs"><GlassSlider v-model="brightness" label="亮度" /></div>
</template>
