<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-vue-next'
import { GlassMenu, GlassMenuContent, GlassMenuItem, GlassMenuTrigger } from '../../components'
import { t } from '../locale'

const sides = computed(() => [
  { side: 'top', label: t('向上展开', 'Open above'), icon: ArrowUp, place: 'col-start-2 row-start-1' },
  { side: 'left', label: t('向左展开', 'Open to the left'), icon: ArrowLeft, place: 'col-start-1 row-start-2' },
  { side: 'right', label: t('向右展开', 'Open to the right'), icon: ArrowRight, place: 'col-start-3 row-start-2' },
  { side: 'bottom', label: t('向下展开', 'Open below'), icon: ArrowDown, place: 'col-start-2 row-start-3' },
] as const)
</script>

<template>
  <div class="grid grid-cols-3 grid-rows-3 gap-2">
    <div v-for="{ side, label, icon, place } in sides" :key="side" :class="place">
      <GlassMenu surface="hybrid">
        <GlassMenuTrigger :aria-label="label" class="w-12 px-0">
          <component :is="icon" aria-hidden="true" />
        </GlassMenuTrigger>
        <GlassMenuContent :side="side" align="center">
          <GlassMenuItem>{{ t('重命名', 'Rename') }}</GlassMenuItem>
          <GlassMenuItem>{{ t('复制副本', 'Duplicate') }}</GlassMenuItem>
          <GlassMenuItem>{{ t('归档', 'Archive') }}</GlassMenuItem>
        </GlassMenuContent>
      </GlassMenu>
    </div>
  </div>
</template>
