<script setup lang="ts">
import { GlassButton, GlassToaster, createToaster } from '../../components'
const toaster = createToaster()
function notify() {
  toaster.error('同步失败', { description: '稍后可重新提交。' })
}
function save() {
  toaster.promise(new Promise(resolve => setTimeout(resolve, 700)), {
    loading: '正在保存',
    success: '已保存',
    error: '保存失败',
  })
}
</script>

<template>
  <div class="flex flex-wrap justify-center gap-3">
    <GlassButton @click="notify">错误提示</GlassButton>
    <GlassButton @click="save">异步保存</GlassButton>
    <GlassToaster :toaster="toaster" side="bottom" title="通知" />
  </div>
</template>
