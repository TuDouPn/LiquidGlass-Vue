<script setup lang="ts">
import { GlassButton, GlassSelect, type GlassSurface } from '../../components'
import { t } from '../locale'

withDefaults(defineProps<{ surface?: GlassSurface }>(), { surface: 'hybrid' })

const options = [
  { value: 'daily', label: t('每天', 'Daily') },
  { value: 'weekly', label: t('每周', 'Weekly') },
  { value: 'monthly', label: t('每月', 'Monthly') },
]
</script>

<template>
  <form class="flex max-w-full flex-wrap items-end justify-center gap-3">
    <GlassSelect :surface="surface" :label="t('摘要频率', 'Digest frequency')" :options="options"
      name="frequency" default-value="weekly" />
    <GlassButton :surface="surface" size="lg" type="reset">{{ t('重置', 'Reset') }}</GlassButton>
  </form>
</template>
