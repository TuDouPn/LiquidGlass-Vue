<script setup lang="ts">
import { t } from '../locale'
import { GlassBadge, GlassCard } from '../../components'
</script>

<template>
  <div class="w-full max-w-72 px-2 pt-3">
    <GlassCard surface="frosted" class="relative rounded-2xl px-4 pb-3.5 pt-5">
      <GlassBadge :text="t('新功能', 'New')" class="absolute -top-2.5 -right-1.5 z-10 bg-[#1d6dcd]" />
      <strong class="text-base">{{ t('十二月更新', 'December update') }}</strong>
      <p class="mt-2 text-sm leading-relaxed">{{ t('滑杆、开关和复选框已加入组件库。', 'Sliders, switches, and checkboxes have joined the library.') }}</p>
    </GlassCard>
  </div>
</template>
