<script setup lang="ts">
import { GlassMenu, type GlassMenuEntry } from '../../components'
import { ref } from 'vue'
const choice = ref('')
const items: GlassMenuEntry[] = [
  { value: '打开', label: '打开' },
  { value: '重命名', label: '重命名' },
  { value: '删除', label: '删除', destructive: true },
]
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <GlassMenu label="文件菜单" :items="items" @select="choice = $event" />
    <p v-if="choice" role="status">已选择 {{ choice }}</p>
  </div>
</template>
