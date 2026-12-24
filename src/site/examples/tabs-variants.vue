<script setup lang="ts">
import { t } from '../locale'
import { computed, ref } from 'vue'
import { GlassTabs } from '../../components'

const tools = [
  { value: 'select', label: t('选择', 'Select'), detail: t('移动并调整图层大小', 'Move and resize layers') },
  { value: 'crop', label: t('裁剪', 'Crop'), detail: t('裁去画面多余的边缘', 'Trim the edges of the image') },
  { value: 'type', label: t('文字', 'Text'), detail: t('添加或编辑一段文字', 'Add or edit a line of text') },
  { value: 'layers', label: t('图层', 'Layers'), detail: t('调整内容的上下顺序', 'Reorder content') },
]
const tool = ref<string | null>('select')
const active = computed(() => tools.find(item => item.value === tool.value))
</script>

<template>
  <div class="flex flex-wrap items-center justify-center gap-5">
    <GlassTabs surface="hybrid" v-model="tool" :options="tools" :label="t('编辑工具', 'Editing tools')" orientation="vertical" />
    <div aria-live="polite">
      <strong>{{ active?.label }}</strong>
      <p>{{ active?.detail }}</p>
    </div>
  </div>
</template>
