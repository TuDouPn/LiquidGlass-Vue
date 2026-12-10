<script setup lang="ts">
import { GlassDropdownMenu, type GlassMenuEntry } from '../../components'
import { ref } from 'vue'
const chosen = ref('')
const items: GlassMenuEntry[] = [
  { value: '重命名', label: '重命名' },
  { value: '创建副本', label: '创建副本' },
  { value: '删除', label: '删除', destructive: true },
]
</script>

<template>
  <div class="grid justify-items-center gap-3">
    <GlassDropdownMenu label="选项" over="center" :items="items" @select="chosen = $event" />
    <p v-if="chosen" role="status">已选择 {{ chosen }}</p>
  </div>
</template>
