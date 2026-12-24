<script setup lang="ts">
import { t } from '../locale'
import { GlassButton, GlassSurfaceProvider, GlassToaster, createToaster, type GlassSurface } from '../../components'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })
const toaster = createToaster()
</script>

<template>
  <GlassButton surface="hybrid" @click="toaster.success(t('已归档', 'Archived'), { description: t('消息已移到归档。', 'The message moved to the archive.') })">{{ t('显示通知', 'Show notification') }}</GlassButton>
  <GlassSurfaceProvider :surface="surface">
    <GlassToaster :toaster="toaster" side="bottom" :labels="{ less: t('收起', 'Show less'), clear: t('清空', 'Clear') }" :title="t('通知', 'Notifications')" />
  </GlassSurfaceProvider>
</template>
