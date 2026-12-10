<script setup lang="ts">
import { GlassButton, GlassToaster, createToaster } from '../../components'
const toaster = createToaster()
</script>

<template>
  <GlassButton @click="toaster.success('已归档', { description: '消息已移到归档。' })">显示通知</GlassButton>
  <GlassToaster :toaster="toaster" side="bottom" title="通知" />
</template>
