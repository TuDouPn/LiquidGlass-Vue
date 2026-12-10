<script setup lang="ts">
import { GlassMenu, type GlassMenuEntry } from '../../components'
import { ref } from 'vue'

const choice = ref('')
const items: GlassMenuEntry[] = [
  { value: '重命名', label: '重命名' },
  { value: '移动到', label: '移动到', items: [
    { value: '归档', label: '归档' },
    { value: '收藏', label: '收藏' },
  ] },
  { value: '删除', label: '删除', disabled: true },
]
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <div class="flex flex-wrap justify-center gap-3">
      <GlassMenu label="文件菜单" :items="items" @select="choice = $event" />
      <GlassMenu label="向上展开" :items="items" side="top" @select="choice = $event" />
    </div>
    <p v-if="choice" role="status">已选择 {{ choice }}</p>
  </div>
</template>
