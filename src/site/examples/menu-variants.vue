<script setup lang="ts">
import { ref } from 'vue'
import { SlidersHorizontal } from 'lucide-vue-next'
import {
  GlassMenu, GlassMenuCheckboxItem, GlassMenuContent, GlassMenuGroup, GlassMenuItem,
  GlassMenuLabel, GlassMenuRadioGroup, GlassMenuRadioItem, GlassMenuSeparator,
  GlassMenuShortcut, GlassMenuTrigger,
} from '../../components'
import { t } from '../locale'

const sidebar = ref(true)
const preview = ref(false)
const sort = ref('name')
</script>

<template>
  <GlassMenu surface="hybrid">
    <GlassMenuTrigger><SlidersHorizontal aria-hidden="true" /> {{ t('视图', 'View') }}</GlassMenuTrigger>
    <GlassMenuContent align="center" class="min-w-56">
      <GlassMenuGroup>
        <GlassMenuLabel>{{ t('显示', 'Show') }}</GlassMenuLabel>
        <GlassMenuCheckboxItem v-model:checked="sidebar" value="sidebar">{{ t('侧栏', 'Sidebar') }}</GlassMenuCheckboxItem>
        <GlassMenuCheckboxItem v-model:checked="preview" value="preview">{{ t('预览', 'Preview') }}</GlassMenuCheckboxItem>
      </GlassMenuGroup>
      <GlassMenuSeparator />
      <GlassMenuGroup>
        <GlassMenuLabel>{{ t('排序方式', 'Sort by') }}</GlassMenuLabel>
        <GlassMenuRadioGroup v-model:value="sort">
          <GlassMenuRadioItem value="name">{{ t('名称', 'Name') }}</GlassMenuRadioItem>
          <GlassMenuRadioItem value="date">{{ t('修改日期', 'Date modified') }}</GlassMenuRadioItem>
          <GlassMenuRadioItem value="size">{{ t('大小', 'Size') }}</GlassMenuRadioItem>
        </GlassMenuRadioGroup>
      </GlassMenuGroup>
      <GlassMenuSeparator />
      <GlassMenuItem shortcut="Mod+R">{{ t('刷新', 'Refresh') }} <GlassMenuShortcut /></GlassMenuItem>
    </GlassMenuContent>
  </GlassMenu>
</template>
