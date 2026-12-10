<script setup lang="ts">
import { GlassButton, GlassDialog } from '../../components'
import { ref } from 'vue'
const open = ref(false)
</script>

<template>
  <GlassButton @click="open = true">春季发布</GlassButton>
  <GlassDialog v-model="open" title="春季发布" description="新版本预览即将开始。" confirm-label="知道了" />
</template>
