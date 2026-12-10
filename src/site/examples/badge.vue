<script setup lang="ts">
import { GlassBadge, GlassCard } from '../../components'
</script>

<template>
  <div class="w-full max-w-72 px-2 pt-3">
    <GlassCard class="relative rounded-2xl px-4 pb-3.5 pt-5">
      <GlassBadge text="新功能" class="absolute -top-2.5 -right-1.5 z-10 bg-[#1d6dcd]" />
      <strong class="text-base">十二月更新</strong>
      <p class="mt-2 text-sm leading-relaxed">滑杆、开关和复选框已加入组件库。</p>
    </GlassCard>
  </div>
</template>
