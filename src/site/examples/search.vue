<script setup lang="ts">
import { GlassSearch } from '../../components'
import { ref } from 'vue'
import { Folder, LayoutGrid } from 'lucide-vue-next'
const selection = ref('')
const layers = [
  { value: 'apps', label: '应用', icon: LayoutGrid, items: [
    { value: 'calendar', label: '日历' },
    { value: 'notes', label: '备忘录' },
  ] },
  { value: 'files', label: '文件', icon: Folder, items: [
    { value: 'brief', label: '设计方案' },
    { value: 'notes-file', label: '会议备忘' },
  ] },
]
</script>

<template>
  <div class="grid w-full max-w-sm gap-3">
    <GlassSearch label="搜索应用和文件" placeholder="搜索日历、备忘录或会议" :layers="layers"
      :on-action="item => selection = item.label" />
    <p v-if="selection" role="status">已选择 {{ selection }}</p>
  </div>
</template>
