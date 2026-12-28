<script setup lang="ts">
import { t } from '../locale'
import { GlassButton, GlassSurfaceProvider, GlassToaster, createToaster, type GlassSurface } from '../../components'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })
const toaster = createToaster()
</script>

<template>
  <GlassButton surface="hybrid" @click="toaster.success(t('已归档', 'Archived'), { description: t('消息已移到归档。', 'The message moved to the archive.') })">{{ t('显示通知', 'Show notification') }}</GlassButton>
  <GlassSurfaceProvider :surface="surface">
    <GlassToaster :toaster="toaster" side="bottom" :title="t('通知', 'Notifications')"
      :aria-label="t('归档通知', 'Archive notifications')" :pending-announcement="t('正在处理', 'Working')"
      :labels="{ close: t('关闭通知', 'Dismiss notification'), less: t('收起', 'Show less'), clear: t('清空', 'Clear') }" />
  </GlassSurfaceProvider>
</template>
