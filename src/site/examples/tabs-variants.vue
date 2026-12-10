<script setup lang="ts">
import { computed, ref } from 'vue'
import { GlassTabs } from '../../components'

const tools = [
  { value: 'select', label: '选择', detail: '移动并调整图层大小' },
  { value: 'crop', label: '裁剪', detail: '裁去画面多余的边缘' },
  { value: 'type', label: '文字', detail: '添加或编辑一段文字' },
  { value: 'layers', label: '图层', detail: '调整内容的上下顺序' },
]
const tool = ref<string | null>('select')
const active = computed(() => tools.find(item => item.value === tool.value))
</script>

<template>
  <div class="flex flex-wrap items-center justify-center gap-5">
    <GlassTabs v-model="tool" :options="tools" label="编辑工具" orientation="vertical" />
    <div aria-live="polite">
      <strong>{{ active?.label }}</strong>
      <p>{{ active?.detail }}</p>
    </div>
  </div>
</template>
