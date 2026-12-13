<script setup lang="ts">
withDefaults(defineProps<{ text: string; delay?: number }>(), { delay: 0 })
</script>

<template>
  <span>
    <span class="sr-only">{{ text }}</span>
    <span aria-hidden="true" :style="{ '--glass-at': delay + 's' }">
      <span v-for="(char, index) in Array.from(text)" :key="index" data-glass-char="" :style="{ '--glass-c': index }">{{ char }}</span>
    </span>
  </span>
</template>
