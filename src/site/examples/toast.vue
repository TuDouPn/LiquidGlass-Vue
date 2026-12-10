<script setup lang="ts">
import { t } from '../locale'
import { GlassButton, GlassToaster, createToaster } from '../../components'
const toaster = createToaster()
</script>

<template>
  <GlassButton @click="toaster.success(t('已归档', 'Archived'), { description: t('消息已移到归档。', 'The message moved to the archive.') })">{{ t('显示通知', 'Show notification') }}</GlassButton>
  <GlassToaster :toaster="toaster" side="bottom" :labels="{ less: t('收起', 'Show less'), clear: t('清空', 'Clear') }" :title="t('通知', 'Notifications')" />
</template>
