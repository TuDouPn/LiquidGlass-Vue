<script setup lang="ts">
import { t } from '../locale'
import { GlassBadge } from '../../components'
const statuses = [
  { text: t('新功能', 'New feature'), color: 'bg-[#1d6dcd]' },
  { text: t('测试版', 'Beta'), color: 'bg-violet-700' },
  { text: t('已上线', 'Live'), color: 'bg-emerald-700' },
  { text: t('限时', 'Limited time'), color: 'bg-rose-700' },
  { text: t('预览', 'Preview'), color: 'bg-orange-700' },
  { text: t('归档', 'Archive'), color: 'bg-neutral-700' },
]
</script>

<template>
  <div class="flex flex-wrap justify-center gap-2.5">
    <GlassBadge v-for="badge in statuses" :key="badge.text" :text="badge.text" :class="badge.color" :speed="0.3" />
  </div>
</template>
