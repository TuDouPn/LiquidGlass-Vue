<script setup lang="ts">
import { GlassBadge } from '../../components'
const statuses = [
  { text: '新功能', color: 'bg-[#1d6dcd]' },
  { text: '测试版', color: 'bg-violet-700' },
  { text: '已上线', color: 'bg-emerald-700' },
  { text: '限时', color: 'bg-rose-700' },
  { text: '预览', color: 'bg-orange-700' },
  { text: '归档', color: 'bg-neutral-700' },
]
</script>

<template>
  <div class="flex flex-wrap justify-center gap-2.5">
    <GlassBadge v-for="badge in statuses" :key="badge.text" :text="badge.text" :class="badge.color" :speed="0.3" />
  </div>
</template>
