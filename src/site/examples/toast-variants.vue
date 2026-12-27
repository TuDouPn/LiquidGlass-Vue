<script setup lang="ts">
import { t } from '../locale'
import { GlassButton, GlassToaster, createToaster, GlassSurfaceProvider } from '../../components'
const toaster = createToaster()
function notify() {
  toaster.error(t('同步失败', 'Sync failed'), { description: t('稍后可重新提交。', 'Try again later.') })
}
function save() {
  toaster.promise(new Promise(resolve => setTimeout(resolve, 700)), {
    loading: t('正在保存', 'Saving'),
    success: t('已保存', 'Saved'),
    error: t('保存失败', 'Save failed'),
  })
}
</script>

<template>
  <GlassSurfaceProvider surface="hybrid">
    <div class="flex flex-wrap justify-center gap-3">
      <GlassButton @click="notify">{{ t('错误提示', 'Show error') }}</GlassButton>
      <GlassButton @click="save">{{ t('异步保存', 'Save asynchronously') }}</GlassButton>
      <GlassToaster :toaster="toaster" side="bottom" :title="t('通知', 'Notifications')" shortcut="F8"
        :aria-label="t('同步通知', 'Sync notifications')" :pending-announcement="t('正在处理', 'Working')"
        :labels="{ close: t('关闭通知', 'Dismiss notification'), less: t('收起', 'Show less'), clear: t('清空', 'Clear') }" />
    </div>
  </GlassSurfaceProvider>
</template>
